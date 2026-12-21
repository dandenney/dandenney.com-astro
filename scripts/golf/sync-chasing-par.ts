// Syncs Dan's public Chasing Par feed (yardages + new public rounds) into
// src/data/golf/yardages.json and src/data/golf/rounds.ts.
// Usage: yarn golf:sync [--url https://chasing-par.netlify.app/api/public/dandenney/golf.json] [--player dan]
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const DEFAULT_FEED_URL =
  process.env.CHASING_PAR_FEED_URL ||
  "https://chasing-par.netlify.app/api/public/dandenney/golf.json";
const YARDAGES_PATH = join(process.cwd(), "src/data/golf/yardages.json");
const ROUNDS_PATH = join(process.cwd(), "src/data/golf/rounds.ts");

function getArg(flag: string): string | undefined {
  const idx = process.argv.indexOf(flag);
  return idx >= 0 ? process.argv[idx + 1] : undefined;
}

const feedUrl = getArg("--url") ?? DEFAULT_FEED_URL;
const playerId = (getArg("--player") ?? "dan") as "dan" | "misty";

interface Spread {
  low: number;
  typical: number;
  high: number;
  n: number;
}

interface FeedClub {
  id: string;
  label: string;
  short: string;
  site?: string;
  carry: { tee?: Spread; ground?: Spread };
  total: { tee?: Spread; ground?: Spread };
  venues: Record<string, Spread>;
}

interface FeedRound {
  id: string;
  date: string;
  courseName: string;
  venueSlug: string;
  format: string;
  holesPlayed: number;
  tees?: string;
  par?: number;
  score?: number;
  holes?: number[];
  putts?: number;
  gir?: { hit: number; of: number };
  fir?: { hit: number; of: number };
  partners?: string[];
  conditions?: string;
  note?: string;
}

interface ChasingParFeed {
  schema: string;
  generatedAt: string;
  player: { username: string; name: string; handicapIndex?: number };
  yardages: { goodShots: number; card: FeedClub[] };
  rounds: FeedRound[];
}

interface YardageFile {
  format: "stock-yardage";
  version: number;
  exportedAt: string | null;
  goodShots: number;
  players: { id: string; name: string; card: FeedClub[] }[];
}

interface ExistingRound {
  id: number;
  player: string;
  date: string;
  venueSlug: string;
  score?: number;
  holes?: number[];
}

const res = await fetch(feedUrl, { headers: { Accept: "application/json" } });
if (!res.ok) {
  throw new Error(`Failed to fetch ${feedUrl}: HTTP ${res.status}`);
}
const feed = (await res.json()) as ChasingParFeed;
if (feed.schema !== "chasing-par/v1") {
  throw new Error(`Unexpected Chasing Par schema "${feed.schema}"`);
}

// 1. Update player's yardage card inside src/data/golf/yardages.json
const yardagesFile = JSON.parse(readFileSync(YARDAGES_PATH, "utf8")) as YardageFile;
const existingIdx = yardagesFile.players.findIndex((p) => p.id === playerId);
const updatedPlayer = {
  id: playerId,
  name: playerId === "dan" ? "Dan" : feed.player.name,
  card: feed.yardages.card,
};
if (existingIdx >= 0) {
  yardagesFile.players[existingIdx] = updatedPlayer;
} else {
  yardagesFile.players.push(updatedPlayer);
}
yardagesFile.exportedAt = feed.generatedAt;
yardagesFile.goodShots = feed.yardages.goodShots;
writeFileSync(YARDAGES_PATH, `${JSON.stringify(yardagesFile, null, 2)}\n`);
console.log(`Updated ${playerId}'s yardage card (${feed.yardages.card.length} clubs) in src/data/golf/yardages.json`);

// 2. Append any new public rounds to src/data/golf/rounds.ts without reordering existing IDs
const mod = (await import(pathToFileURL(ROUNDS_PATH).href)) as { rounds: ExistingRound[] };
const existingRounds = mod.rounds ?? [];
const existingIds = new Set(existingRounds.map((r) => r.id));
const existingFingerprints = new Set(
  existingRounds
    .filter((r) => r.player === playerId)
    .map((r) => `${r.date}|${r.venueSlug}|${r.score ?? ""}|${(r.holes ?? []).join(",")}`),
);

const newRounds = feed.rounds
  .filter((r) => {
    const importedMatch = /^import_round_(\d+)$/.exec(r.id);
    if (importedMatch && existingIds.has(Number(importedMatch[1]))) return false;
    const fp = `${r.date}|${r.venueSlug}|${r.score ?? ""}|${(r.holes ?? []).join(",")}`;
    return !existingFingerprints.has(fp);
  })
  .sort((a, b) => a.date.localeCompare(b.date));

if (newRounds.length === 0) {
  console.log("No new rounds to append to src/data/golf/rounds.ts.");
} else {
  let nextId = existingRounds.reduce((max, r) => Math.max(max, r.id), 0) + 1;
  const blocks = newRounds.map((r) => {
    const lines: string[] = [
      "  {",
      `    id: ${nextId++},`,
      `    player: ${JSON.stringify(playerId)},`,
      `    date: ${JSON.stringify(r.date)},`,
      `    venueSlug: ${JSON.stringify(r.venueSlug)},`,
      `    format: ${JSON.stringify(r.format || "stroke")},`,
      `    holesPlayed: ${r.holesPlayed},`,
    ];
    if (r.tees) lines.push(`    tees: ${JSON.stringify(r.tees)},`);
    if (typeof r.par === "number") lines.push(`    par: ${r.par},`);
    if (typeof r.score === "number") lines.push(`    score: ${r.score},`);
    if (Array.isArray(r.holes) && r.holes.length > 0) {
      lines.push(`    holes: [${r.holes.join(", ")}],`);
    }
    if (typeof r.putts === "number") lines.push(`    putts: ${r.putts},`);
    if (r.gir) lines.push(`    gir: { hit: ${r.gir.hit}, of: ${r.gir.of} },`);
    if (r.partners?.length) lines.push(`    partners: ${JSON.stringify(r.partners)},`);
    if (r.conditions) lines.push(`    conditions: ${JSON.stringify(r.conditions)},`);
    if (r.note) lines.push(`    note: ${JSON.stringify(r.note)},`);
    lines.push("  },");
    return lines.join("\n");
  });

  const src = readFileSync(ROUNDS_PATH, "utf8");
  const closeIdx = src.lastIndexOf("];");
  if (closeIdx < 0) throw new Error("Could not find closing ]; in src/data/golf/rounds.ts");
  const updated = `${src.slice(0, closeIdx)}${blocks.join("\n")}\n${src.slice(closeIdx)}`;
  writeFileSync(ROUNDS_PATH, updated);
  console.log(`Appended ${newRounds.length} new round(s) to src/data/golf/rounds.ts.`);
}
