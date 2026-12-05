// Imports one SkyTrak session CSV from the video extractor
// (~/Repos/video-screenshot-data-extractor/data/*.csv) into
// src/data/golf/shots/<date>-<player>.csv, then prints the per-club report
// that a session post's analysis is drafted from. Rules: docs/golf/SHOT-DATA.md
//
// Usage:
//   yarn golf:shots <file.csv> --date YYYY-MM-DD [--player dan]
//     [--clubs "1-30:9i,31-60:6i"] [--force] [--dry-run]
//
// --clubs relabels shot ranges when the screen was left on the wrong club.
// Exits 2 (after printing the report) when a club looks like it hides a
// missed switch, so the caller can ask before committing.
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";
import {
  CSV_HEADER,
  LAUNCH_FLOOR,
  clubReport,
  clubsInOrder,
  findClubShift,
  isSolid,
  median,
  normalizeClub,
  parseCsvRows,
  parseShots,
  stockCarry,
  type DatedShots,
  type Shot,
} from "../../src/data/golf/shots.ts";
import type { Club } from "../../src/data/golf/types.ts";

const DIR = join(process.cwd(), "src/data/golf/shots");

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(`--${name}`);
  return i > -1 ? process.argv[i + 1] : undefined;
}
const flag = (name: string) => process.argv.includes(`--${name}`);

const file = process.argv[2];
const date = arg("date");
const player = arg("player") ?? "dan";
if (!file || file.startsWith("--") || !date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
  console.error('Usage: yarn golf:shots <file.csv> --date YYYY-MM-DD [--player dan] [--clubs "1-30:9i,31-60:6i"] [--force] [--dry-run]');
  process.exit(1);
}

/* ---- read and relabel ---- */

const rows = parseCsvRows(readFileSync(file, "utf8"));
if (rows.length === 0) throw new Error(`${file} has no rows`);
const missing = CSV_HEADER.filter((h) => !(h in rows[0]));
if (missing.length) throw new Error(`${file} is missing columns: ${missing.join(", ")}`);

const overrides: { from: number; to: number; club: Club }[] = [];
for (const part of (arg("clubs") ?? "").split(",").map((p) => p.trim()).filter(Boolean)) {
  const m = part.match(/^(\d+)\s*-\s*(\d+)\s*:\s*(.+)$/);
  const club = m ? normalizeClub(m[3]) : undefined;
  if (!m || !club) throw new Error(`Can't read --clubs part "${part}" (want "1-30:9i")`);
  overrides.push({ from: Number(m[1]), to: Number(m[2]), club });
}

const warnings: string[] = [];
for (const r of rows) {
  const n = Number(r.shot);
  const o = overrides.find((x) => n >= x.from && n <= x.to);
  const club = o?.club ?? normalizeClub(r.club);
  if (!club) throw new Error(`Shot ${r.shot}: unknown club "${r.club}". Pass --clubs to set it.`);
  r.club = club;
  const path = Number(r.club_path);
  const ftp = Number(r.face_to_path);
  const ftt = Number(r.face_to_target);
  if ([path, ftp, ftt].every(Number.isFinite) && Math.abs(path + ftp - ftt) > 0.15) {
    warnings.push(`Shot ${r.shot}: club_path + face_to_path = ${(path + ftp).toFixed(1)}, face_to_target says ${ftt}`);
  }
  for (const col of ["carry", "smash_factor", "launch_angle", "offline"]) {
    if (r[col] === "" || !Number.isFinite(Number(r[col]))) warnings.push(`Shot ${r.shot}: ${col} is blank or not a number`);
  }
  if (r.unsure) warnings.push(`Shot ${r.shot}: extractor unsure about ${r.unsure}`);
}

const quote = (v: string) => (/[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
const csv = [CSV_HEADER.join(","), ...rows.map((r) => CSV_HEADER.map((h) => quote(r[h] ?? "")).join(","))].join("\n") + "\n";
const shots = parseShots(csv, basename(file));

/* ---- missed club switch ---- */

const shifts: { club: Club; atShot: number }[] = [];
for (const c of clubsInOrder(shots)) {
  const at = findClubShift(shots, c);
  if (at !== undefined) shifts.push({ club: c, atShot: at });
}

/* ---- write ---- */

const outName = `${date}-${player}.csv`;
const outPath = join(DIR, outName);
if (!flag("dry-run")) {
  if (existsSync(outPath) && !flag("force")) throw new Error(`${outPath} exists. Pass --force to replace it.`);
  mkdirSync(DIR, { recursive: true });
  writeFileSync(outPath, csv);
}

/* ---- report ---- */

const history: DatedShots[] = (existsSync(DIR) ? readdirSync(DIR) : [])
  .filter((f) => f.endsWith(`-${player}.csv`) && f !== outName)
  .map((f) => ({ date: f.slice(0, 10), shots: parseShots(readFileSync(join(DIR, f), "utf8"), f) }));
history.push({ date, shots });

function contactProfile(all: Shot[]) {
  const solid = all.filter(isSolid);
  const spin = median(solid.map((s) => s.backSpin)) ?? 0;
  const ball = median(solid.map((s) => s.ballSpeed)) ?? 0;
  const misses = all.filter((s) => !isSolid(s));
  return {
    count: misses.length,
    // descriptive buckets; SkyTrak doesn't report impact location
    lowLaunch: misses.filter((s) => s.launch < LAUNCH_FLOOR).map((s) => s.shot),
    lowSpin: misses.filter((s) => s.launch >= LAUNCH_FLOOR && s.backSpin < spin * 0.7).map((s) => s.shot),
    highSpin: misses.filter((s) => s.launch >= LAUNCH_FLOOR && s.backSpin > spin * 1.4).map((s) => s.shot),
    medianBallSpeedDrop: Math.round((ball - (median(misses.map((s) => s.ballSpeed)) ?? ball)) * 10) / 10,
  };
}

const halves = (all: Shot[], stock: number | undefined, club: Club) => {
  const mid = Math.ceil(all.length / 2);
  const part = (xs: Shot[]) => {
    const r = clubReport(club, xs, stock);
    return { n: r.n, solid: r.solid, green: r.green };
  };
  return { first: part(all.slice(0, mid)), second: part(all.slice(mid)) };
};

const report = clubsInOrder(shots).map((club) => {
  const stock = stockCarry(history, club, date);
  const r = clubReport(club, shots, stock);
  const prev = history
    .filter((h) => h.date < date && h.shots.some((s) => s.club === club))
    .sort((a, b) => b.date.localeCompare(a.date))[0];
  const prevReport = prev ? clubReport(club, prev.shots, stockCarry(history, club, prev.date)) : undefined;
  const { shots: _s, byShot, ...summary } = r;
  return {
    ...summary,
    shotBuckets: Object.fromEntries(byShot),
    contactMisses: contactProfile(r.shots),
    halves: halves(r.shots, stock, club),
    previous: prevReport && prev
      ? {
          date: prev.date,
          n: prevReport.n,
          solid: prevReport.solid,
          green: prevReport.green,
          stock: prevReport.stock,
          carry: prevReport.carry,
          launch: prevReport.launch,
          backSpin: prevReport.backSpin,
          offline: prevReport.offline,
        }
      : null,
  };
});

console.log(
  JSON.stringify(
    {
      wrote: flag("dry-run") ? null : `src/data/golf/shots/${outName}`,
      date,
      player,
      shots: shots.length,
      clubs: report,
      possibleMissedSwitch: shifts,
      warnings,
    },
    null,
    2,
  ),
);

if (shifts.length) process.exit(2);
