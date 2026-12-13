// Derivations for the 2026 betting year-in-review post.
// Everything here reads the live ledgers, so the post updates as bets are logged
// and settled. Only `eras` (the story's chapter boundaries) is hand-maintained.
import {
  martingaleBets,
  startingBalance,
  getHysaValue,
  getNetImpact,
  getStakeOut,
  type MartingaleBet,
} from "@/data/martingaleBets";
import { rithhmmPicks, rithhmmStartingBalances, type RithhmmPick } from "@/data/rithhmmPicks";
import { dkBets, dkStartingBalance, getDKNetImpact } from "@/data/draftKingsBets";
import { harnessPicks } from "@/data/harnessPicks";
import { expertPicks } from "@/data/expertPicks";
import { mlbExpertPicks } from "@/data/mlbExpertPicks";
import { forwardSettled, flatUnits, passUnits, breakEvenFor } from "@/data/jev/forward";

export type Owner = "dan" | "gardenOf";

/** Story chapters. Dates come from the Obsidian timeline (Writing/Betting Experiment Timeline.md). */
export const eras = [
  { id: "mixed", start: "2026-03-09", label: "Mixed sources", detail: "SportsLine + Rithmm picks, LLMs choose one, the ladder sizes it" },
  { id: "rithmm-only", start: "2026-04-17", label: "Rithmm only", detail: "SportsLine dropped, still on the ladder; harnesses tier the board" },
  { id: "portfolio", start: "2026-05-25", label: "Portfolio", detail: "Ladder retired; bet the supplied Rithmm picks unless there's a historical veto" },
  { id: "football", start: "2026-09-10", label: "Football", detail: "NFL and NCAAF, then NBA; $60 combined per single" },
  { id: "paired", start: "2026-11-08", label: "Paired evidence", detail: "Rithmm card + sportsbook screen, -160 cutoff, Jev forward scores" },
] as const;

const round2 = (n: number) => Math.round(n * 100) / 100;

// ---------------------------------------------------------------------------
// One ledger of placed, settled bets with each owner's net
// ---------------------------------------------------------------------------

export interface LedgerEntry {
  date: string;
  source: "martingale" | "rithmm";
  pick: string;
  sport?: RithhmmPick["sport"];
  propType?: RithhmmPick["propType"];
  result: "win" | "loss" | "push";
  stake: number;
  net: Record<Owner, number>;
}

// Shared Rithmm rows split in integer cents; Dan gets the lower half, GardenOf the odd penny
// (same convention as /betting/rithmm-tracker).
function ownerCents(p: RithhmmPick, owner: Owner, amount: number | undefined): number {
  if (amount == null || (p.bettors === "dan" && owner === "gardenOf")) return 0;
  const cents = Math.round(amount * 100);
  if (p.bettors === "dan") return cents;
  return owner === "dan" ? Math.floor(cents / 2) : Math.ceil(cents / 2);
}

function rithmmOwnerNet(p: RithhmmPick, owner: Owner): number {
  const stake = ownerCents(p, owner, p.betAmount);
  if (p.result === "win" && p.returnAmount != null) return (ownerCents(p, owner, p.returnAmount) - stake) / 100;
  if (p.result === "loss") return -stake / 100;
  return 0;
}

const martingaleOwner = (b: MartingaleBet): Owner => (b.owner === "GardenOf" ? "gardenOf" : "dan");

export const placedRithmm = rithhmmPicks.filter(
  (p) => p.portfolioAction === "bet" && p.betAmount != null && p.result !== "pending",
);

export const ledger: LedgerEntry[] = [
  ...martingaleBets
    .filter((b) => b.result !== "pending")
    .map((b): LedgerEntry => {
      const owner = martingaleOwner(b);
      const net = getNetImpact(b);
      return {
        date: b.date,
        source: "martingale",
        pick: b.pick,
        result: b.result as "win" | "loss",
        stake: getStakeOut(b),
        net: { dan: owner === "dan" ? net : 0, gardenOf: owner === "gardenOf" ? net : 0 },
      };
    }),
  ...placedRithmm.map(
    (p): LedgerEntry => ({
      date: p.date,
      source: "rithmm",
      pick: p.pick,
      sport: p.sport,
      propType: p.propType,
      result: p.result as "win" | "loss" | "push",
      stake: p.betAmount ?? 0,
      net: { dan: rithmmOwnerNet(p, "dan"), gardenOf: rithmmOwnerNet(p, "gardenOf") },
    }),
  ),
].sort((a, b) => a.date.localeCompare(b.date));

const combinedNet = (e: LedgerEntry) => e.net.dan + e.net.gardenOf;

/** The last date anything settled, in any ledger. The post's "as of". */
export const asOf = [
  ...ledger.map((e) => e.date),
  ...rithhmmPicks.filter((p) => p.result !== "pending").map((p) => p.date),
].sort().at(-1)!;

export const pendingCount =
  rithhmmPicks.filter((p) => p.result === "pending").length +
  martingaleBets.filter((b) => b.result === "pending").length;

// ---------------------------------------------------------------------------
// Bankroll over time
// ---------------------------------------------------------------------------

export interface BankrollPoint {
  date: string;
  dan: number;
  gardenOf: number;
  combined: number;
}

/** Day-end balances. Both bettors start at $500; GardenOf's first bet is 2026-03-15. */
export const bankroll: BankrollPoint[] = (() => {
  const points: BankrollPoint[] = [];
  let dan = startingBalance;
  let gardenOf = startingBalance;
  for (const e of ledger) {
    dan += e.net.dan;
    gardenOf += e.net.gardenOf;
    const point = { date: e.date, dan: round2(dan), gardenOf: round2(gardenOf), combined: round2(dan + gardenOf) };
    if (points.at(-1)?.date === e.date) points[points.length - 1] = point;
    else points.push(point);
  }
  return points;
})();

const firstDate = (owner: Owner) =>
  martingaleBets.filter((b) => martingaleOwner(b) === owner).map((b) => b.date).sort()[0];

const final = bankroll.at(-1)!;
const low = bankroll.reduce((min, p) => (p.combined < min.combined ? p : min), bankroll[0]);
const high = bankroll.reduce((max, p) => (p.combined > max.combined ? p : max), bankroll[0]);

export const headline = {
  start: startingBalance * 2,
  final: final.combined,
  net: round2(final.combined - startingBalance * 2),
  dan: final.dan,
  gardenOf: final.gardenOf,
  hysa: {
    dan: round2(getHysaValue(firstDate("dan"), asOf)),
    gardenOf: round2(getHysaValue(firstDate("gardenOf"), asOf)),
  },
  low,
  high,
  bets: ledger.length,
  staked: round2(ledger.reduce((t, e) => t + e.stake, 0)),
};

// ---------------------------------------------------------------------------
// Records
// ---------------------------------------------------------------------------

export interface Record_ {
  wins: number;
  losses: number;
  pushes: number;
  /** wins / (wins + losses), 0..1 */
  hitRate: number;
}

export function recordOf(results: { result: string }[]): Record_ {
  const wins = results.filter((r) => r.result === "win").length;
  const losses = results.filter((r) => r.result === "loss").length;
  const pushes = results.filter((r) => r.result === "push" || r.result === "void").length;
  return { wins, losses, pushes, hitRate: wins + losses ? wins / (wins + losses) : 0 };
}

export interface MoneyRow extends Record_ {
  label: string;
  staked: number;
  net: number;
  roi: number;
}

function moneyRow(label: string, entries: LedgerEntry[]): MoneyRow {
  const staked = entries.reduce((t, e) => t + e.stake, 0);
  const net = entries.reduce((t, e) => t + combinedNet(e), 0);
  return { label, ...recordOf(entries), staked: round2(staked), net: round2(net), roi: staked ? net / staked : 0 };
}

function groupRows<T>(items: T[], key: (item: T) => string): [string, T[]][] {
  const groups = new Map<string, T[]>();
  for (const item of items) {
    const k = key(item);
    groups.set(k, [...(groups.get(k) ?? []), item]);
  }
  return [...groups.entries()];
}

// ---------------------------------------------------------------------------
// Era 1: the Martingale
// ---------------------------------------------------------------------------

const martingaleLedger = ledger.filter((e) => e.source === "martingale");
const danMartingale = martingaleBets.filter((b) => martingaleOwner(b) === "dan" && b.result !== "pending");

const martingaleLow = bankroll
  .filter((p) => p.date <= (martingaleLedger.at(-1)?.date ?? ""))
  .reduce((min, p) => (p.combined < min.combined ? p : min), bankroll[0]);

export const martingale = {
  ...moneyRow("Martingale", martingaleLedger),
  first: martingaleLedger[0]?.date,
  last: martingaleLedger.at(-1)?.date,
  series: new Set(martingaleBets.map((b) => `${martingaleOwner(b)}:${b.seriesId}`)).size,
  biggestStake: Math.max(...martingaleBets.map(getStakeOut)),
  biggestStakeBet: martingaleBets.reduce((max, b) => (getStakeOut(b) > getStakeOut(max) ? b : max)),
  longestLosingRun: danMartingale.reduce(
    (acc, b) => {
      const run = b.result === "loss" ? acc.run + 1 : 0;
      return { run, max: Math.max(acc.max, run) };
    },
    { run: 0, max: 0 },
  ).max,
  /** Where the combined bankroll bottomed out during the ladder. */
  low: martingaleLow,
  /** The early high before the March slide. */
  peakBeforeLow: bankroll
    .filter((p) => p.date < martingaleLow.date)
    .reduce((max, p) => (p.combined > max.combined ? p : max), bankroll[0]),
  /** Ending balances, which became the Rithmm tracker's starting balances. */
  handoff: rithhmmStartingBalances,
  byMonth: groupRows(martingaleLedger, (e) => e.date.slice(0, 7)).map(([month, entries]) => moneyRow(month, entries)),
};

// ---------------------------------------------------------------------------
// The DraftKings side branch (separate bankroll, Dan only)
// ---------------------------------------------------------------------------

const dkSettled = dkBets.filter((b) => b.result !== "pending");
export const draftKings = {
  ...recordOf(dkSettled),
  start: dkStartingBalance,
  net: round2(dkSettled.reduce((t, b) => t + getDKNetImpact(b), 0)),
  first: dkBets[0]?.date,
  last: dkBets.at(-1)?.date,
  bets: dkBets.length,
  bonusBets: dkBets.filter((b) => b.isBonus).length,
  biggestStake: Math.max(...dkBets.map((b) => b.stakeOut)),
};

// ---------------------------------------------------------------------------
// SportsLine experts (scraped Mar 25 – Apr 11, before we dropped them)
// ---------------------------------------------------------------------------

export const sportsline = {
  nba: { count: expertPicks.length, experts: new Set(expertPicks.map((p) => p.authorName)).size, ...recordOf(expertPicks) },
  mlb: { count: mlbExpertPicks.length, experts: new Set(mlbExpertPicks.map((p) => p.authorName)).size, ...recordOf(mlbExpertPicks) },
  all: recordOf([...expertPicks, ...mlbExpertPicks]),
  experts: new Set([...expertPicks, ...mlbExpertPicks].map((p) => p.authorName)).size,
  /** Break-even at a standard -110 price. */
  breakEven: breakEvenFor("-110"),
};

// ---------------------------------------------------------------------------
// The harness bake-off (April 18–29)
// ---------------------------------------------------------------------------

export const harnesses = groupRows(
  harnessPicks.filter((p) => p.result !== "pending"),
  (p) => p.source,
).map(([source, picks]) => ({ source, ...recordOf(picks) }));

// ---------------------------------------------------------------------------
// Rithmm: the board vs what we bet
// ---------------------------------------------------------------------------

const settledBoard = rithhmmPicks.filter((p) => p.result !== "pending");
const rithmmLedger = ledger.filter((e) => e.source === "rithmm");

export const rithmm = {
  board: { count: settledBoard.length, ...recordOf(settledBoard), first: settledBoard[0]?.date },
  placed: moneyRow("Placed", rithmmLedger),
  notPlaced: recordOf(settledBoard.filter((p) => p.portfolioAction !== "bet")),
  /** Average break-even hit rate implied by the prices we took. */
  placedBreakEven:
    placedRithmm.reduce((t, p) => t + breakEvenFor(p.odds), 0) / Math.max(placedRithmm.length, 1),
};

const sportOrder = ["NBA", "NFL", "NCAAF", "WNBA", "MLB"];

/** By sport: how the whole board hit next to how the picks we bet hit, plus the money. */
export const bySport = sportOrder
  .map((sport) => {
    const board = settledBoard.filter((p) => p.sport === sport);
    return { sport, board: recordOf(board), boardCount: board.length, ...moneyRow(sport, rithmmLedger.filter((e) => e.sport === sport)) };
  })
  .filter((row) => row.boardCount > 0);

const propLabels: Record<string, string> = {
  "receptions-under": "Receptions unders",
  "assists-under": "Assists unders",
  "combo-under": "Combo unders (P+R+A etc.)",
  "combo-over": "Combo overs",
  "rushing-yards-under": "Rushing yards unders",
  "run-line": "MLB run lines",
  moneyline: "Moneylines",
  "rebounds-under": "Rebounds unders",
  "assists-over": "Assists overs",
  "rush-attempts-under": "Rush attempts unders",
  spread: "Spreads",
  "steals-under": "Steals unders",
  "blocks-under": "Blocks unders",
  "points-under": "Points unders",
};

/** Placed bets by market, for markets with at least `min` bets, sorted by net. */
export function byMarket(min = 4): MoneyRow[] {
  return groupRows(rithmmLedger, (e) => e.propType ?? "other")
    .filter(([, entries]) => entries.length >= min)
    .map(([prop, entries]) => moneyRow(propLabels[prop] ?? prop, entries))
    .sort((a, b) => b.net - a.net);
}

/** Rithmm's stated confidence vs how often those picks actually hit (whole board). */
export const confidenceBuckets = [
  { label: "Under 60%", lo: 0, hi: 60 },
  { label: "60–65%", lo: 60, hi: 65 },
  { label: "65–70%", lo: 65, hi: 70 },
  { label: "70%+", lo: 70, hi: 101 },
]
  .map((bucket) => {
    const picks = settledBoard.filter((p) => p.confidence != null && p.confidence >= bucket.lo && p.confidence < bucket.hi);
    const stated = picks.reduce((t, p) => t + (p.confidence ?? 0), 0) / Math.max(picks.length, 1) / 100;
    return { ...bucket, count: picks.length, stated, ...recordOf(picks) };
  })
  .filter((b) => b.count > 0);

// ---------------------------------------------------------------------------
// NFL reception unders: the leak found in the Nov 16 review
// ---------------------------------------------------------------------------

const lineOf = (pick: string) => Number(pick.match(/(?:Under|Over)\s+([\d.]+)/i)?.[1] ?? NaN);

const receptionUnders = rithmmLedger.filter((e) => e.propType === "receptions-under");

export const receptionSplit = [
  moneyRow("3.5 or lower", receptionUnders.filter((e) => lineOf(e.pick) <= 3.5)),
  moneyRow("4.5 or higher", receptionUnders.filter((e) => lineOf(e.pick) >= 4.5)),
];

// ---------------------------------------------------------------------------
// Jev forward test (scores made before the game)
// ---------------------------------------------------------------------------

const jevRecord = (entries: typeof forwardSettled) => ({
  ...recordOf(entries.map((e) => e.pick)),
  count: entries.length,
  units: round2(flatUnits(entries)),
});

const jevPasses = forwardSettled.filter((e) => !e.ruleWouldBet);
export const jev = {
  scored: forwardSettled.length,
  rule: jevRecord(forwardSettled.filter((e) => e.ruleWouldBet)),
  passes: {
    count: jevPasses.length,
    dodged: jevPasses.filter((e) => e.pick.result === "loss").length,
    missed: jevPasses.filter((e) => e.pick.result === "win").length,
    units: round2(passUnits(jevPasses)),
  },
};

// ---------------------------------------------------------------------------
// Formatting helpers for the post
// ---------------------------------------------------------------------------

export const money = (n: number, sign = false) => {
  const whole = Number.isInteger(Math.round(Math.abs(n) * 100) / 100);
  const s = Math.abs(n).toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: whole ? 0 : 2,
    maximumFractionDigits: whole ? 0 : 2,
  });
  if (n < 0) return `-${s}`;
  return sign ? `+${s}` : s;
};

export const pct = (n: number, digits = 0) => `${(n * 100).toFixed(digits)}%`;

export const rec = (r: Record_) => `${r.wins}-${r.losses}${r.pushes ? `-${r.pushes}` : ""}`;

export const longDate = (iso: string) =>
  new Date(`${iso}T12:00:00`).toLocaleDateString("en-US", { month: "long", day: "numeric" });
