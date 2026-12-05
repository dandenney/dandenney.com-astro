/**
 * Site-side shot data: loads every CSV in src/data/golf/shots/ at build
 * time and ties it to the Session that names it in `shotFile`. Pure rules
 * and stats live in shots.ts.
 */
import { sessions } from "@/data/golf/sessions";
import { CLUB_ORDER, type Club, type ClubMetrics, type Player, type Session } from "@/data/golf/types";
import {
  clubReport,
  clubsInOrder,
  parseShots,
  stockCarry,
  type ClubReport,
  type DatedShots,
  type Shot,
} from "@/data/golf/shots";

const files = import.meta.glob<string>("/src/data/golf/shots/*.csv", {
  query: "?raw",
  import: "default",
  eager: true,
});

const byName = new Map<string, Shot[]>();
for (const [path, text] of Object.entries(files)) {
  const name = path.split("/").pop()!;
  byName.set(name, parseShots(text, name));
}

for (const s of sessions) {
  if (s.shotFile && !byName.has(s.shotFile)) {
    throw new Error(`Session ${s.id} names shotFile "${s.shotFile}", which isn't in src/data/golf/shots/`);
  }
}

export function shotsFor(session: Session): Shot[] | undefined {
  return session.shotFile ? byName.get(session.shotFile) : undefined;
}

/** Shot-data sessions for a player, oldest first. */
export function getShotSessions(player: Player = "dan"): Session[] {
  return sessions
    .filter((s) => s.player === player && s.shotFile)
    .sort((a, b) => a.date.localeCompare(b.date) || a.id - b.id);
}

function history(player: Player): DatedShots[] {
  return getShotSessions(player).map((s) => ({ date: s.date, shots: shotsFor(s)! }));
}

export interface SessionShotReport {
  session: Session;
  shots: Shot[];
  clubs: ClubReport[];
  n: number;
  green: number;
  solid: number;
}

const reportCache = new Map<number, SessionShotReport>();

export function getSessionShotReport(session: Session): SessionShotReport | undefined {
  const cached = reportCache.get(session.id);
  if (cached) return cached;
  const shots = shotsFor(session);
  if (!shots) return undefined;
  const h = history(session.player);
  const clubs = clubsInOrder(shots).map((c) => clubReport(c, shots, stockCarry(h, c, session.date)));
  const report: SessionShotReport = {
    session,
    shots,
    clubs,
    n: shots.length,
    green: clubs.reduce((t, c) => t + c.green, 0),
    solid: clubs.reduce((t, c) => t + c.solid, 0),
  };
  reportCache.set(session.id, report);
  return report;
}

/**
 * The summary `clubs[]` a shot session contributes to the older machinery
 * (records, bag, ledger filters). Only counts and the longest shot: averages
 * from the shot era start fresh and stay out of pre-shot-data trends.
 */
export function derivedClubMetrics(session: Session): ClubMetrics[] {
  const r = getSessionShotReport(session);
  if (!r) return session.clubs;
  return r.clubs.map((c) => ({ club: c.club, shots: c.n, longest: c.longest }));
}

export interface ClubSessionPoint {
  session: Session;
  report: ClubReport;
}

/** Every shot-data session that included a club, oldest first. */
export function getClubHistory(club: Club, player: Player = "dan"): ClubSessionPoint[] {
  return getShotSessions(player).flatMap((s) => {
    const r = getSessionShotReport(s)?.clubs.find((c) => c.club === club);
    return r ? [{ session: s, report: r }] : [];
  });
}

/** Clubs with any shot data, in bag order. */
export function getShotClubs(player: Player = "dan"): Club[] {
  const seen = new Set<Club>();
  for (const s of getShotSessions(player)) for (const sh of shotsFor(s)!) seen.add(sh.club);
  return CLUB_ORDER.filter((c) => seen.has(c));
}

export function sessionPostHref(session: Session): string {
  return `/golf/sessions/${session.date}`;
}

export function clubHref(club: Club): string {
  return `/golf/clubs/${club}`;
}
