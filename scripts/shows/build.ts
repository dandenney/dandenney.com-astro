/**
 * Merge raw ticket-history exports into the public show log.
 *
 *   yarn shows:build                      # shows.json, listening_room.json, remembered_shows.json in the repo root
 *   yarn shows:build a.json b.json ...    # any set of exports sharing the show schema
 *
 * The raw exports carry order ids, account handles, seat numbers and free-text
 * notes that mention other people. None of that is copied: the output keeps
 * only what the page renders. Shows marked `attended: false` are dropped.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

type RawSeats = { section?: string | null; row?: string | null; ticket_type?: string | null };
type RawSource = { ticket_count?: number | null; seats?: RawSeats | null };
type RawShow = {
  id: string;
  type: string;
  date: string;
  start_time?: string | null;
  headliner: string;
  performers?: string[];
  tour?: string | null;
  openers?: string[];
  venue: { name: string; city: string; state: string };
  attended?: boolean | null;
  notes?: string | null;
  sources?: RawSource[];
};

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const outPath = resolve(root, "src/data/shows/shows.json");
const inputs = (process.argv.slice(2).length ? process.argv.slice(2) : ["shows.json", "listening_room.json", "remembered_shows.json"]).map(
  (p) => resolve(root, p),
);

const clean = (value?: string | null) => value?.trim() || null;

const byId = new Map<string, RawShow>();
for (const path of inputs) {
  if (!existsSync(path)) {
    console.error(`Missing export: ${path}`);
    process.exit(1);
  }
  const raw = JSON.parse(readFileSync(path, "utf8")) as { shows: RawShow[] };
  for (const show of raw.shows) byId.set(show.id, show);
}

const seen = new Set<string>();
const shows = [...byId.values()]
  .filter((show) => show.attended !== false)
  .filter((show) => {
    // The same night can surface from two platforms under different ids.
    const key = `${show.date}|${show.headliner.toLowerCase()}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  })
  .sort((a, b) => b.date.localeCompare(a.date))
  .map((show) => {
    const sources = show.sources ?? [];
    const counts = sources.map((s) => s.ticket_count).filter((n): n is number => typeof n === "number");
    const seats = sources.map((s) => s.seats).find((s) => s && (s.section || s.row || s.ticket_type));
    const notes = show.notes ?? "";
    const formerName = notes.match(/Venue was (?:named|called) (?:the )?(.+?) at the time/)?.[1];
    const noteTour = notes.match(/Tour: ([^.]+)\./)?.[1];
    return {
      id: show.id,
      type: show.type,
      date: show.date,
      startTime: clean(show.start_time),
      headliner: show.headliner.trim(),
      performers: show.performers ?? [],
      tour: clean(show.tour) ?? clean(noteTour),
      openers: show.openers ?? [],
      venue: {
        name: show.venue.name,
        ...(formerName ? { nameThen: formerName } : {}),
        city: show.venue.city,
        state: show.venue.state,
      },
      tickets: counts.length ? counts.reduce((sum, n) => sum + n, 0) : null,
      seat: seats
        ? { section: clean(seats.section), row: clean(seats.row), type: clean(seats.ticket_type) }
        : null,
    };
  });

mkdirSync(dirname(outPath), { recursive: true });
writeFileSync(outPath, `${JSON.stringify(shows, null, 2)}\n`);
console.log(`Wrote ${shows.length} shows from ${inputs.length} export(s) to ${outPath}`);
