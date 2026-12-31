export const digest = 'e580aca84e7a6ab1e2e69932ca50fc2fda589f1e6a479c7fa1a43008bb81de66';
export const sources = {
  "2": "https://www.dandenney.com/posts",
  "3": "https://www.dandenney.com/factory",
  "4": "https://www.dandenney.com/blips",
  "5": "https://www.dandenney.com/no-reserv-ai-tions",
  "7": "https://www.dandenney.com/music/shows",
  "8": "https://www.dandenney.com/music/reviews"
};
const end = '2027-12-31';
export const questions = [
  {
    title: 'Will six more ideas make it out of the Factory by spring?',
    clue: 'The Possibility Factory shipped 19 projects between October 16 and Christmas Day in 2026.', refs:[3],
    rule: 'Count distinct shipped project pages dated January through March 2027. Six or more wins. Skip pitches and updates to older projects.', date:'2027-03-31',
  },
  {
    title: 'Will Blips beat blog posts at halftime?',
    clue: 'When Hermes sealed its forecast, Blips led 8–7 for 2026. Then Dan wrote a Blip about this question.', refs:[4,2],
    rule: 'Compare entries dated January through June 2027 in the two indexes. Count mini courses listed under Posts. A tie is No.', date:'2027-06-30',
  },
  {
    title: 'Will No ReservAItions serve its 300th stop before October?',
    clue: 'The atlas closed 2026 at 250 stops. Freddy’s in Lenoir City got the milestone episode.', refs:[5],
    rule: 'Yes if the all-stops total is at least 300 at the cutoff. Use the main index, not map pins or the highest episode number.', date:'2027-09-30',
  },
  {
    title: 'Will Dan break the seven-post streak with an eighth?',
    clue: 'The blog logged seven posts in 2025 and seven again in 2026. Back in 2023 it had fourteen.', refs:[2],
    rule: 'Count the 2027 section of Posts. Eight or more is Yes. An edit to a previous year’s post doesn’t count.', date:end,
  },
  {
    title: 'Will the Ryman take the crown back from The Pinnacle?',
    clue: 'On Admit One the Ryman led 2–1 in 2025. The Pinnacle won 4–3 in 2026.', refs:[7],
    rule: 'Compare 2027 show entries at Ryman Auditorium and The Pinnacle in Nashville. One listing, one vote, regardless of openers or genre. Only a strict Ryman lead wins.', date:end,
  },
  {
    title: 'Will Heavy Rotation reach 425 reviews?',
    clue: 'At the end of 2026, 391 tracks from Lately had full write-ups.', refs:[8],
    rule: 'Use the track total on the song reviews index at year’s end. At least 425 is Yes. Backfilled reviews count; unreviewed playlist adds don’t.', date:end,
  },
];

export function blank() {
  return {edition:digest, picks:questions.map(()=>null), locked:null, entered:questions.map(()=>null), results:questions.map(()=>null)};
}
export function provisional(ballot,i) {
  return ballot.results[i] !== null && (!ballot.entered[i] || ballot.entered[i] <= questions[i].date);
}
export function check({edition, picks, locked, results, entered=questions.map(()=>null)}) {
  const list = a => Array.isArray(a) && a.length === questions.length;
  if (edition !== digest || !list(picks) || !list(results) || !list(entered) ||
      !entered.every(d => d === null || (typeof d==='string' && /^\d{4}-\d{2}-\d{2}$/.test(d) && new Date(d).toISOString().slice(0,10)===d)) ||
      (locked !== null && (typeof locked !== 'string' || new Date(locked).toISOString() !== locked)) ||
      !picks.every(p => (!locked && p === null) || (Number.isInteger(p) && p >= 0 && p <= 100)) ||
      !results.every(r => r === null || (locked && [0,1,'void'].includes(r)))) throw Error('Invalid ballot');
  return {edition,picks,locked,results,entered};
}
export const parse = text => check(JSON.parse(text));
export function lock(b) {
  if (b.locked) throw Error('Already locked');
  return check({...b, locked:new Date().toISOString()});
}
// Integer hundredths keep ties exact up to the final division.
export function score(picks, results) {
  let loss = 0, n = 0;
  results.forEach((r,i) => {
    if (r !== 0 && r !== 1) return;
    loss += (picks[i] - 100*r)**2;
    n++;
  });
  return n ? loss/(10000*n) : null;
}
