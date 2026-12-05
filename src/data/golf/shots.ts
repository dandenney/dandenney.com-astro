/**
 * Shot data: parsing, classification, and per-club stats for the SkyTrak
 * CSVs in src/data/golf/shots/. Pure functions with type-only imports, so
 * scripts/golf/import-shots.ts can run this file under plain Node too.
 *
 * Rules and their reasoning: docs/golf/SHOT-DATA.md. Change a threshold here
 * and every session recomputes.
 */
import type { Club } from "@/data/golf/types";

/** Smash factor at or above this counts as solid contact. */
export const SOLID_SMASH = 1.2;
/** Launch below this is a top, whatever the smash says. Degrees. */
export const LAUNCH_FLOOR = 8;
/** Green box half-size as a fraction of stock carry, both depth and width. */
export const GREEN_TOLERANCE = 0.1;
/** Stock carry pools this session plus this many earlier ones with the club. */
export const STOCK_LOOKBACK = 2;

export interface Shot {
  shot: number;
  club: Club;
  total: number;
  carry: number;
  /** yards, + right / − left */
  offline: number;
  launch: number;
  backSpin: number;
  descent: number;
  maxHeight: number;
  smash: number;
  ballSpeed: number;
  clubSpeed: number;
  sideAngle: number;
  sideSpin: number;
  /** degrees, + in-to-out */
  clubPath: number;
  /** degrees, + open to path */
  faceToPath: number;
  /** degrees, + open */
  faceToTarget: number;
  /** SkyTrak's launch window for the selected club, e.g. [14, 19] */
  launchOptimal?: [number, number];
  unsure: string[];
}

export type Bucket = "green" | "long" | "short" | "left" | "right" | "contact";

export const BUCKET_ORDER: Bucket[] = ["green", "long", "short", "left", "right", "contact"];

export const BUCKET_LABEL: Record<Bucket, string> = {
  green: "Green",
  long: "Long",
  short: "Short",
  left: "Left",
  right: "Right",
  contact: "Contact",
};

/* ---------- CSV ---------- */

export const CSV_HEADER = [
  "shot", "club", "total", "carry", "offline", "launch_angle", "back_spin", "descent_angle",
  "max_height", "smash_factor", "ball_speed", "club_speed", "side_angle", "side_spin",
  "club_path", "face_to_path", "face_to_target", "shot_score", "avg_total", "launch_optimal", "unsure",
] as const;

const SITE_CLUBS: Club[] = ["driver", "3w", "5w", "hybrid", "4i", "5i", "6i", "7i", "8i", "9i", "pw", "gw", "sw", "lw", "putter"];

/** SkyTrak's screen labels ("6 IRON", "SW", "DRIVER") or a site key, to a site key. */
export function normalizeClub(raw: string): Club | undefined {
  const s = raw.trim().toLowerCase();
  if ((SITE_CLUBS as string[]).includes(s)) return s as Club;
  const iron = s.match(/^(\d)\s*-?\s*iron$/);
  if (iron) {
    const key = `${iron[1]}i`;
    return (SITE_CLUBS as string[]).includes(key) ? (key as Club) : undefined;
  }
  const wood = s.match(/^(\d)\s*-?\s*wood$/);
  if (wood) {
    const key = `${wood[1]}w`;
    return (SITE_CLUBS as string[]).includes(key) ? (key as Club) : undefined;
  }
  if (/hybrid|rescue/.test(s)) return "hybrid";
  if (/^(dr|driver)$/.test(s)) return "driver";
  if (/^(pw|pitching wedge)$/.test(s)) return "pw";
  if (/^(gw|aw|gap wedge|approach wedge)$/.test(s)) return "gw";
  if (/^(sw|sand wedge)$/.test(s)) return "sw";
  if (/^(lw|lob wedge)$/.test(s)) return "lw";
  if (/^(putter|pt)$/.test(s)) return "putter";
  return undefined;
}

/** Splits one CSV line, honoring double quotes. */
function splitLine(line: string): string[] {
  const out: string[] = [];
  let cur = "";
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (quoted) {
      if (ch === '"' && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else if (ch === '"') quoted = false;
      else cur += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ",") {
      out.push(cur);
      cur = "";
    } else cur += ch;
  }
  out.push(cur);
  return out;
}

export interface RawRow {
  [column: string]: string;
}

export function parseCsvRows(text: string): RawRow[] {
  const lines = text.replace(/\r/g, "").split("\n").filter((l) => l.trim() !== "");
  if (lines.length === 0) return [];
  const header = splitLine(lines[0]).map((h) => h.trim());
  return lines.slice(1).map((line) => {
    const cells = splitLine(line);
    const row: RawRow = {};
    header.forEach((h, i) => (row[h] = (cells[i] ?? "").trim()));
    return row;
  });
}

const num = (v: string | undefined): number => {
  if (v === undefined || v.trim() === "") return Number.NaN;
  return Number(v);
};

function parseWindow(v: string | undefined): [number, number] | undefined {
  const m = v?.match(/^\s*(\d+(?:\.\d+)?)\s*-\s*(\d+(?:\.\d+)?)\s*$/);
  return m ? [Number(m[1]), Number(m[2])] : undefined;
}

/** Parse one session file. Throws on a club label it can't place, so a bad file fails the build. */
export function parseShots(text: string, source = "shot file"): Shot[] {
  return parseCsvRows(text).map((r, i) => {
    const club = normalizeClub(r.club ?? "");
    if (!club) throw new Error(`${source}: row ${i + 1} has unknown club "${r.club}"`);
    return {
      shot: num(r.shot),
      club,
      total: num(r.total),
      carry: num(r.carry),
      offline: num(r.offline),
      launch: num(r.launch_angle),
      backSpin: num(r.back_spin),
      descent: num(r.descent_angle),
      maxHeight: num(r.max_height),
      smash: num(r.smash_factor),
      ballSpeed: num(r.ball_speed),
      clubSpeed: num(r.club_speed),
      sideAngle: num(r.side_angle),
      sideSpin: num(r.side_spin),
      clubPath: num(r.club_path),
      faceToPath: num(r.face_to_path),
      faceToTarget: num(r.face_to_target),
      launchOptimal: parseWindow(r.launch_optimal),
      unsure: (r.unsure ?? "").split(/\s+/).filter(Boolean),
    };
  });
}

/* ---------- stats ---------- */

const finite = (xs: number[]) => xs.filter((x) => Number.isFinite(x));

export function quantile(xs: number[], q: number): number | undefined {
  const s = finite(xs).sort((a, b) => a - b);
  if (s.length === 0) return undefined;
  const pos = (s.length - 1) * q;
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  return s[lo] + (s[hi] - s[lo]) * (pos - lo);
}

export const median = (xs: number[]) => quantile(xs, 0.5);

/* ---------- classification ---------- */

export function isSolid(s: Shot): boolean {
  return s.smash >= SOLID_SMASH && s.launch >= LAUNCH_FLOOR && Number.isFinite(s.carry);
}

/** Bucket a shot against a stock carry. */
export function classify(s: Shot, stock: number): Bucket {
  if (!isSolid(s)) return "contact";
  const tol = stock * GREEN_TOLERANCE;
  const dd = s.carry - stock;
  const dx = Number.isFinite(s.offline) ? s.offline : 0;
  const inDepth = Math.abs(dd) <= tol;
  const inWidth = Math.abs(dx) <= tol;
  if (inDepth && inWidth) return "green";
  if (Math.abs(dd) >= Math.abs(dx)) return dd > 0 ? "long" : "short";
  return dx > 0 ? "right" : "left";
}

/** A session's shots, tagged with its date so stock carry can look back. */
export interface DatedShots {
  date: string;
  shots: Shot[];
}

/**
 * Stock carry for a club as of one session: median solid carry pooled from
 * that session and up to STOCK_LOOKBACK earlier sessions with the club.
 * `history` is every session, any order.
 */
export function stockCarry(history: DatedShots[], club: Club, asOf: string): number | undefined {
  const pools = history
    .filter((h) => h.date <= asOf)
    .map((h) => ({ date: h.date, solid: h.shots.filter((s) => s.club === club && isSolid(s)) }))
    .filter((h) => h.solid.length > 0)
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, STOCK_LOOKBACK + 1);
  const carries = pools.flatMap((p) => p.solid.map((s) => s.carry));
  const m = median(carries);
  return m === undefined ? undefined : Math.round(m * 10) / 10;
}

export interface ShapeRead {
  /** median club path, degrees, + in-to-out */
  path: number;
  /** median face to path, degrees, + open */
  faceToPath: number;
  /** median face to target, degrees, + open */
  faceToTarget: number;
  /** "a draw", "a pull-hook", ... in plain words */
  words: string;
}

function shapeWords(path: number, ftp: number, ftt: number): string {
  const start = ftt > 2 ? "starts right" : ftt < -2 ? "starts left" : "starts on line";
  const curve = ftp < -4 ? "hooks left" : ftp < -1.5 ? "draws left" : ftp > 4 ? "slices right" : ftp > 1.5 ? "fades right" : "flies fairly straight";
  const dir = path > 1.5 ? "in-to-out" : path < -1.5 ? "out-to-in" : "neutral";
  return `${dir} path, the ball ${start} and ${curve}`;
}

export interface ClubReport {
  club: Club;
  shots: Shot[];
  buckets: Record<Bucket, number>;
  byShot: Map<number, Bucket>;
  n: number;
  solid: number;
  green: number;
  stock?: number;
  /** half-size of the green box, yards */
  tolerance?: number;
  /** solid shots only */
  carry?: { median: number; p25: number; p75: number; spread: number };
  /** all shots, the honest number */
  carryAll?: number;
  total?: number;
  /** longest total of any shot */
  longest?: number;
  launch?: number;
  launchWindow?: [number, number];
  backSpin?: number;
  maxHeight?: number;
  descent?: number;
  clubSpeed?: number;
  ballSpeed?: number;
  smash?: number;
  /** median offline of solid shots, + right */
  offline?: number;
  shape?: ShapeRead;
}

const r1 = (v: number | undefined) => (v === undefined ? undefined : Math.round(v * 10) / 10);
const r2 = (v: number | undefined) => (v === undefined ? undefined : Math.round(v * 100) / 100);

function modeWindow(shots: Shot[]): [number, number] | undefined {
  const counts = new Map<string, { w: [number, number]; n: number }>();
  for (const s of shots) {
    if (!s.launchOptimal) continue;
    const k = s.launchOptimal.join("-");
    const c = counts.get(k) ?? { w: s.launchOptimal, n: 0 };
    c.n++;
    counts.set(k, c);
  }
  return [...counts.values()].sort((a, b) => b.n - a.n)[0]?.w;
}

export function clubReport(club: Club, shots: Shot[], stock: number | undefined): ClubReport {
  const mine = shots.filter((s) => s.club === club);
  const solid = mine.filter(isSolid);
  const buckets = Object.fromEntries(BUCKET_ORDER.map((b) => [b, 0])) as Record<Bucket, number>;
  const byShot = new Map<number, Bucket>();
  for (const s of mine) {
    const b = stock === undefined ? (isSolid(s) ? "short" : "contact") : classify(s, stock);
    buckets[b]++;
    byShot.set(s.shot, b);
  }
  const pick = (f: (s: Shot) => number, from = solid) => from.map(f);
  const cMed = median(pick((s) => s.carry));
  const p25 = quantile(pick((s) => s.carry), 0.25);
  const p75 = quantile(pick((s) => s.carry), 0.75);
  const path = median(pick((s) => s.clubPath));
  const ftp = median(pick((s) => s.faceToPath));
  const ftt = median(pick((s) => s.faceToTarget));
  const totals = finite(mine.map((s) => s.total));

  return {
    club,
    shots: mine,
    buckets,
    byShot,
    n: mine.length,
    solid: solid.length,
    green: buckets.green,
    stock,
    tolerance: stock === undefined ? undefined : r1(stock * GREEN_TOLERANCE),
    carry:
      cMed !== undefined && p25 !== undefined && p75 !== undefined
        ? { median: r1(cMed)!, p25: r1(p25)!, p75: r1(p75)!, spread: r1(p75 - p25)! }
        : undefined,
    carryAll: r1(median(mine.map((s) => s.carry))),
    total: r1(median(pick((s) => s.total))),
    longest: totals.length ? Math.max(...totals) : undefined,
    launch: r1(median(pick((s) => s.launch))),
    launchWindow: modeWindow(mine),
    backSpin: median(pick((s) => s.backSpin)) === undefined ? undefined : Math.round(median(pick((s) => s.backSpin))!),
    maxHeight: r1(median(pick((s) => s.maxHeight))),
    descent: r1(median(pick((s) => s.descent))),
    clubSpeed: r1(median(pick((s) => s.clubSpeed))),
    ballSpeed: r1(median(pick((s) => s.ballSpeed))),
    smash: r2(median(pick((s) => s.smash))),
    offline: r1(median(pick((s) => s.offline))),
    shape:
      path !== undefined && ftp !== undefined && ftt !== undefined
        ? { path: r1(path)!, faceToPath: r1(ftp)!, faceToTarget: r1(ftt)!, words: shapeWords(path, ftp, ftt) }
        : undefined,
  };
}

/** Clubs present in a shot list, in the order they were first hit. */
export function clubsInOrder(shots: Shot[]): Club[] {
  const seen: Club[] = [];
  for (const s of shots) if (!seen.includes(s.club)) seen.push(s.club);
  return seen;
}

/**
 * Likely missed club switch: a run of shots labeled one club whose solid
 * carry shifts sharply partway through. Returns the shot number where the
 * shift starts, or undefined.
 */
export function findClubShift(shots: Shot[], club: Club): number | undefined {
  const mine = shots.filter((s) => s.club === club && isSolid(s));
  if (mine.length < 8) return undefined;
  let best: { at: number; gap: number } | undefined;
  for (let i = 4; i <= mine.length - 4; i++) {
    const a = median(mine.slice(0, i).map((s) => s.carry))!;
    const b = median(mine.slice(i).map((s) => s.carry))!;
    const la = median(mine.slice(0, i).map((s) => s.launch))!;
    const lb = median(mine.slice(i).map((s) => s.launch))!;
    const dCarry = Math.abs(a - b) / Math.max(a, b);
    const dLaunch = Math.abs(la - lb) / Math.max(la, lb);
    // a different club moves carry and launch in opposite directions
    if (dCarry >= 0.08 && dLaunch >= 0.12 && Math.sign(a - b) === -Math.sign(la - lb)) {
      const gap = dCarry + dLaunch;
      if (!best || gap > best.gap) best = { at: mine[i].shot, gap };
    }
  }
  return best?.at;
}
