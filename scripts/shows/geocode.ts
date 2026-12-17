/**
 * Pin every venue in the public show log to coordinates.
 *
 *   yarn shows:geocode            # look up venues not yet in venues.json
 *   yarn shows:geocode --retry    # also retry venues that failed before
 *
 * Results are cached in src/data/shows/venues.json, so a venue is only ever
 * looked up once. Entries with `"source": "manual"` are hand-pinned and never
 * overwritten. `venue-queries.json` maps a venue to a street address to search
 * instead of its name (and can mark the pin approximate), for rooms OpenStreetMap
 * files badly or not at all. Only the venue name, city and state leave the machine.
 * Lookups go to OpenStreetMap's Nominatim at its 1 request/second limit.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

type Venue = { name: string; city: string; state: string };
type Pin = {
  name: string;
  city: string;
  state: string;
  coordinates: [number, number]; // [lng, lat]
  approximate?: boolean;
  source: "nominatim" | "manual";
  matched?: string;
};
type Cache = Record<string, Pin>;

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const showsPath = resolve(root, "src/data/shows/shows.json");
const venuesPath = resolve(root, "src/data/shows/venues.json");
const queriesPath = resolve(root, "src/data/shows/venue-queries.json");

const STATES: Record<string, string> = {
  AL: "Alabama", AZ: "Arizona", CA: "California", CO: "Colorado", FL: "Florida", GA: "Georgia",
  IL: "Illinois", KY: "Kentucky", LA: "Louisiana", MA: "Massachusetts", MD: "Maryland",
  MI: "Michigan", MO: "Missouri", NC: "North Carolina", NJ: "New Jersey", NY: "New York",
  OH: "Ohio", OK: "Oklahoma", PA: "Pennsylvania", SC: "South Carolina", TN: "Tennessee",
  TX: "Texas", VA: "Virginia", WA: "Washington",
};

const venueKey = (v: Venue) => `${v.name}|${v.city}|${v.state}`;

const shows = JSON.parse(readFileSync(showsPath, "utf8")) as { venue: Venue }[];
const venues = new Map<string, Venue>();
for (const { venue } of shows) venues.set(venueKey(venue), venue);

const cache: Cache = existsSync(venuesPath) ? JSON.parse(readFileSync(venuesPath, "utf8")) : {};
const queries: Record<string, { query: string; approximate?: boolean }> = existsSync(queriesPath)
  ? JSON.parse(readFileSync(queriesPath, "utf8"))
  : {};
const retry = process.argv.includes("--retry");
const todo = [...venues.entries()].filter(([key]) => !cache[key] || (retry && cache[key].source !== "manual"));

type Hit = { lat: string; lon: string; display_name: string; address?: { state?: string } };

const search = async (query: string, state: string): Promise<Hit | null> => {
  const url = new URL("https://nominatim.openstreetmap.org/search");
  url.search = new URLSearchParams({
    q: query,
    format: "jsonv2",
    addressdetails: "1",
    limit: "5",
    countrycodes: "us",
  }).toString();
  const res = await fetch(url, { headers: { "User-Agent": "venue-geocoder/1.0" } });
  if (!res.ok) throw new Error(`Nominatim ${res.status} for "${query}"`);
  const hits = (await res.json()) as Hit[];
  const want = STATES[state];
  return hits.find((hit) => !want || hit.address?.state === want) ?? null;
};

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

const failed: string[] = [];
for (const [key, venue] of todo) {
  const override = queries[key];
  const first = await search(override?.query ?? `${venue.name}, ${venue.city}, ${venue.state}`, venue.state);
  await sleep(1100);
  // Fall back to the bare venue name for rooms OSM files under a different city.
  const hit = first ?? (override ? null : await search(venue.name, venue.state));
  if (!first && !override) await sleep(1100);
  if (!hit) {
    failed.push(key);
    console.log(`  MISS  ${key}`);
    continue;
  }
  cache[key] = {
    ...venue,
    coordinates: [Number(Number(hit.lon).toFixed(5)), Number(Number(hit.lat).toFixed(5))],
    ...(override?.approximate ? { approximate: true } : {}),
    source: "nominatim",
    matched: hit.display_name,
  };
  console.log(`  ok    ${key}\n          -> ${hit.display_name}`);
}

const sorted = Object.fromEntries(Object.entries(cache).sort(([a], [b]) => a.localeCompare(b)));
writeFileSync(venuesPath, `${JSON.stringify(sorted, null, 2)}\n`);
console.log(`\n${todo.length - failed.length} pinned, ${failed.length} missed, ${Object.keys(sorted).length}/${venues.size} venues in cache`);
if (failed.length) {
  console.log("Add the misses to venues.json by hand with \"source\": \"manual\" (and \"approximate\": true if the pin is a guess).");
}
