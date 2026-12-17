import rawShows from "@/data/shows/shows.json";

export interface Show {
  id: string;
  type: string;
  date: string;
  startTime: string | null;
  headliner: string;
  performers: string[];
  tour: string | null;
  openers: string[];
  venue: { name: string; nameThen?: string; city: string; state: string };
  tickets: number | null;
  seat: { section: string | null; row: string | null; type: string | null } | null;
}

/** Every ticketed show on record, newest first. Regenerate with `yarn shows:build`. */
export const shows = rawShows as Show[];

export const normalizeAct = (name: string) =>
  name
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/^the\s+/, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

/** Everyone on the bill: the round's performers (or the headliner), then openers. */
export const showActs = (show: Show) => [
  ...(show.performers.length ? show.performers : [show.headliner]),
  ...show.openers,
];

/** Today's date in Nashville as YYYY-MM-DD, for splitting upcoming from past. */
export const todayInNashville = () =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "America/Chicago" }).format(new Date());

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/** Date parts from a YYYY-MM-DD string, without a timezone shift. */
export const showDateParts = (date: string) => {
  const [year, month, day] = date.split("-").map(Number);
  return {
    year: String(year),
    month: MONTHS[month - 1],
    day: String(day).padStart(2, "0"),
    weekday: DAYS[new Date(Date.UTC(year, month - 1, day)).getUTCDay()],
  };
};

export const formatShowTime = (time: string | null) => {
  if (!time) return null;
  const [hours, minutes] = time.split(":").map(Number);
  const suffix = hours >= 12 ? "PM" : "AM";
  return `${hours % 12 || 12}${minutes ? `:${String(minutes).padStart(2, "0")}` : ""} ${suffix}`;
};

/** "Sec 104 · Row C", "GA", "VIP", or null when the order carried no seat. */
export const formatSeat = (show: Show) => {
  const seat = show.seat;
  if (!seat) return null;
  if (seat.section && seat.row) return `Sec ${seat.section} · Row ${seat.row}`;
  if (seat.section) return /^ga$/i.test(seat.section) ? "GA" : `Sec ${seat.section}`;
  return seat.type;
};

/** Cache key shared with scripts/shows/geocode.ts and venues.json. */
export const venueKey = (venue: { name: string; city: string; state: string }) =>
  `${venue.name}|${venue.city}|${venue.state}`;

export interface VenueTally {
  name: string;
  city: string;
  state: string;
  count: number;
  firstYear: string;
  lastYear: string;
  /** Newest first, in the order given. */
  shows: Show[];
}

export const venueTallies = (list: Show[]): VenueTally[] => {
  const byName = new Map<string, VenueTally>();
  for (const show of list) {
    const year = show.date.slice(0, 4);
    const tally = byName.get(show.venue.name);
    if (!tally) {
      byName.set(show.venue.name, {
        name: show.venue.name,
        city: show.venue.city,
        state: show.venue.state,
        count: 1,
        firstYear: year,
        lastYear: year,
        shows: [show],
      });
      continue;
    }
    tally.count++;
    tally.shows.push(show);
    if (year < tally.firstYear) tally.firstYear = year;
    if (year > tally.lastYear) tally.lastYear = year;
  }
  return [...byName.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
};

/** Past shows where any of the given artists was on the bill, newest first. */
export const showsSeenLive = (artists: string[]) => {
  const names = new Set(artists.map(normalizeAct).filter(Boolean));
  const today = todayInNashville();
  return shows.filter((show) => show.date < today && showActs(show).some((act) => names.has(normalizeAct(act))));
};
