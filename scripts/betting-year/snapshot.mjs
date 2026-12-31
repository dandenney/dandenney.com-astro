// Dumps every number the 2026 betting year-in-review post uses, so an update can diff
// "what changed since last time" instead of rereading the ledgers.
//
//   node scripts/betting-year/snapshot.mjs           # print to stdout
//   node scripts/betting-year/snapshot.mjs --write   # also save docs/betting-year/snapshot.json
//
// jiti loads the TypeScript data modules with the @/ alias, the same way Astro does.
import { createJiti } from "jiti";
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const jiti = createJiti(import.meta.url, { alias: { "@": path.join(root, "src") } });
const y = await jiti.import(path.join(root, "src/data/betting/yearInReview.ts"));

const r1 = (n) => Math.round(n * 1000) / 1000;
const slim = (row) => ({ record: y.rec(row), hitRate: r1(row.hitRate), ...(row.net != null && { net: row.net, roi: r1(row.roi), staked: row.staked }) });

const snapshot = {
  asOf: y.asOf,
  pending: y.pendingCount,
  headline: y.headline,
  martingale: { ...slim(y.martingale), low: y.martingale.low, peakBeforeLow: y.martingale.peakBeforeLow },
  draftKings: { ...slim(y.draftKings), net: y.draftKings.net },
  sportsline: { nba: slim(y.sportsline.nba), mlb: slim(y.sportsline.mlb), experts: y.sportsline.experts },
  rithmm: {
    board: slim(y.rithmm.board),
    placed: slim(y.rithmm.placed),
    notPlaced: slim(y.rithmm.notPlaced),
    placedBreakEven: r1(y.rithmm.placedBreakEven),
  },
  bySport: Object.fromEntries(y.bySport.map((s) => [s.sport, { board: slim(s.board), placed: slim(s) }])),
  byMarket: Object.fromEntries(y.byMarket(4).map((m) => [m.label, slim(m)])),
  confidence: Object.fromEntries(y.confidenceBuckets.map((b) => [b.label, { count: b.count, stated: r1(b.stated), hit: r1(b.hitRate) }])),
  receptionSplit: Object.fromEntries(y.receptionSplit.map((m) => [m.label, slim(m)])),
  jev: y.jev,
  monthly: Object.fromEntries(
    Object.entries(
      y.ledger.reduce((acc, e) => {
        const m = e.date.slice(0, 7);
        (acc[m] ??= []).push(e);
        return acc;
      }, {}),
    ).map(([m, entries]) => [m, { bets: entries.length, net: Math.round(entries.reduce((t, e) => t + e.net.dan + e.net.gardenOf, 0) * 100) / 100 }]),
  ),
};

// Interpretive sentences in the post that the numbers can quietly stop supporting.
// `section` is the post heading the sentence lives under.
const sport = (name) => y.bySport.find((s) => s.sport === name);
const conf = y.confidenceBuckets;
snapshot.claims = [
  { id: "net-positive", section: "intro", text: "We turned $1,000 into more than $1,000", holds: y.headline.net > 0 },
  { id: "martingale-barely-even", section: "intro / We started with a Martingale", text: "The Martingale survived but barely broke even", holds: Math.abs(y.martingale.net) < 150 },
  { id: "dk-lost-most", section: "The side quest that went sideways", text: "DraftKings lost most of its money (net worse than -$375)", holds: y.draftKings.net < -375 },
  { id: "dk-winning-record", section: "The side quest that went sideways", text: "DraftKings had a winning record", holds: y.draftKings.wins > y.draftKings.losses },
  { id: "sportsline-coinflip", section: "SportsLine lost our trust", text: "SportsLine overall was near break-even at -110 (within 3 points)", holds: Math.abs(y.sportsline.all.hitRate - y.sportsline.breakEven) < 0.03 },
  { id: "selection-barely-beat-board", section: "Rithmm became the source", text: "Picks we bet hit within 3 points of the picks we skipped, and above them", holds: y.rithmm.placed.hitRate >= y.rithmm.notPlaced.hitRate && y.rithmm.placed.hitRate - y.rithmm.notPlaced.hitRate < 0.03 },
  { id: "mlb-worst", section: "Rithmm became the source", text: "MLB placed bets hit far below the MLB board and lost money", holds: !!sport("MLB") && sport("MLB").hitRate < sport("MLB").board.hitRate - 0.1 && sport("MLB").net < 0 },
  { id: "nba-best", section: "Rithmm became the source", text: "NBA was the biggest money-maker", holds: y.bySport.every((s) => s.net <= (sport("NBA")?.net ?? -Infinity)) },
  { id: "confidence-inverted", section: "Higher confidence didn't mean more likely", text: "Hit rate falls as stated confidence rises (60-65 > 65-70 > 70+)", holds: conf.length >= 4 && conf[1].hitRate > conf[2].hitRate && conf[2].hitRate > conf[3].hitRate },
  { id: "reception-leak", section: "Football made the experiment real again", text: "4.5+ reception unders lost money while 3.5-or-lower made money", holds: y.receptionSplit[1].net < 0 && y.receptionSplit[0].net > 0 },
  { id: "jev-agrees-better", section: "The execution layer", text: "Jev's bet calls made units and its passes would have cost units", holds: y.jev.rule.units > 0 && y.jev.passes.units < 0 },
  { id: "low-on-martingale", section: "stat tiles", text: "The lowest point happened during the Martingale", holds: y.headline.low.date <= (y.martingale.last ?? "") },
];

const json = JSON.stringify(snapshot, null, 2);
console.log(json);
const broken = snapshot.claims.filter((c) => !c.holds);
if (broken.length) console.error(`\n${broken.length} claim(s) no longer hold:\n${broken.map((c) => `- [${c.id}] ${c.text} (${c.section})`).join("\n")}`);
if (process.argv.includes("--write")) writeFileSync(path.join(root, "docs/betting-year/snapshot.json"), `${json}\n`);
