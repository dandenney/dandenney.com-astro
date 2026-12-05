# Ball Flight: shot data

Status: agreed 2026-12-05. Builds on `PLAN.md`; this is the next stage of the
section, not a replacement for it.

Dan and Misty practice at GOLFTEC on SkyTrak. GOLFTEC doesn't export the data,
so after each session we screen-record every shot's results screen, and
`~/Repos/video-screenshot-data-extractor` (`./run.sh videos/<session>.MOV`)
turns the video into a CSV, one row per shot, about 60 to 70 shots. The
extractor matched a careful manual reading on 2,300+ values with zero errors.

Before this, sessions were hand-logged summaries (`sessions.ts` `clubs[]`) or
Stock Yardage "good shots only" exports. With every shot available, a session
becomes a post in a logged series, and patterns live on per-club pages.

---

## Decisions

| Question | Decision |
| --- | --- |
| Raw or summarized | **Raw.** Dan's CSVs are committed to `src/data/golf/shots/<date>-dan.csv`. Everything else is derived at build time, so changing a rule recomputes every session. |
| Session link | The `Session` entry in `sessions.ts` stays the anchor and points at its CSV with `shotFile`. When present, the CSV is the source of truth: `clubs[]` stays empty and is derived. |
| Whose data | **Dan's.** Misty's CSVs keep getting made but only enter this repo if Dan puts them there. The repo is public, so a committed CSV is published. |
| Who writes | **Hybrid.** Claude drafts the analysis from the data (`aiGenerated`). Dan adds an optional note from the bay in his own words, now or later. The page labels which is which. |
| Mishits | Kept, never hidden. Every shot is classified, and the misses are the part of the game Dan most wants to improve. |
| Publishing | Straight to `main`. Dan edits after. |

## Classifying a shot

All thresholds live in `src/data/golf/shots.ts`. Change them there and every
session recomputes.

1. **Contact.** A shot is *solid* when `smash_factor >= 1.20` **and**
   `launch_angle >= 8`. The launch floor catches tops that keep their smash
   (two Dec 4 6-irons had 1.25 and 1.30 smash and launched at 1°).
   Everything else is a **contact mishit**: thin, fat, topped.
2. **Stock carry.** Per club, the median carry of solid shots pooled from
   this session and up to two previous shot-data sessions with that club. It
   moves with Dan as he improves and is never typed in. A club's first
   session uses its own solid shots.
3. **The green box.** A solid shot is **green** when carry is within ±10% of
   stock carry **and** offline is within ±10% of stock carry. At 140 yards that
   is a box about 28 deep by 28 wide, roughly a green. It shrinks for wedges.
4. Solid shots outside the box are **long / short** or **left / right**,
   whichever axis missed by more, relative to the tolerance.

Headline per club: **Green X of N**.

What the screen's "lane" does not decide anything; the green box replaced it.

## A session post

`src/content/golf-sessions/<YYYY-MM-DD>.md`, served at
`/golf/sessions/<YYYY-MM-DD>`. Frontmatter carries `sessionId`, `title`,
`summary`, an optional `bayNote` (Dan's words, verbatim), and
`aiGenerated: true`. The body is Claude's analysis.

Page order: headline per club, Dan's note, the analysis, then one section
per club:

1. **Green X of N** with a stacked bar: green, long, short, left, right, contact.
2. **Top-down landing chart**: every shot by carry and offline, the green box
   drawn, contact mishits faded.
3. **Solid-shot numbers**: carry median and spread, launch against SkyTrak's
   `launch_optimal` window, spin, peak height, descent, club and ball speed.
4. **Shape**: median club path and face-to-path on solid shots, in words.
5. **Since last time**: green rate, carry, and spread against the previous
   session with this club.
6. **Every shot**: collapsed table.

Left out: `shot_score` (unreliable), `avg_total` (SkyTrak's running mean),
raw `side_spin` / `side_angle` (the chart and shape say it better).

### Writing the analysis

- Every claim traces to a number in the import summary or a prior session.
- Lead with contact and the green rate; that is what Dan is working on.
- Mishit diagnosis stays hedged: low launch + low spin + low smash is
  "consistent with thin contact", high spin + low ball speed "consistent with
  fat". SkyTrak doesn't report impact location.
- Compare to prior sessions with the same club when they exist.
- No em dashes. Short paragraphs. No invented feelings; those are Dan's note.

## Patterns over time

`/golf/clubs/<club>` for every club with shot data: green rate and contact
rate per session, stock carry with its spread, the miss pattern, launch and
spin against the window, and links to each post. Pre-shot-data numbers for
that club appear only as faded reference, never on the line.

Cross-club patterns (fatigue late in a session, long clubs missing right) are
caught in post analysis first. A dedicated view only if they keep recurring.

## History

Sessions 1 to 7 stay as they are, under "Before the shot data" on
`/golf/sessions`. Dec 4 (session 8) is post #1; its Stock Yardage numbers
were replaced by the CSV. Longest-shot records carry across eras because the
derived `clubs[]` still supplies `shots` and `longest`. Averaged metrics start
fresh.

## The main page

At launch: posts flow into Recent activity with their green count, and
Progress gains a green-rate strip per club linking to the club pages.

**Review after 4 to 5 posts**: decide on green-rate records, moving the
yardage card from Stock Yardage to shot-data stock carry, and flying the
latest session's shots on the 3D hero. Until then the yardage card stays
frozen at its 2026-12-05 export.

## Adding a session

```
/add-golf-shots ~/Repos/video-screenshot-data-extractor/data/dan-december-11.csv
  shots 1-30 9i, 31-60 6i
  notes: felt rushed on the 6s
```

Under the hood: `yarn golf:shots <csv> --date YYYY-MM-DD [--clubs "1-30:9i,31-60:6i"]`
normalizes club labels, writes `src/data/golf/shots/<date>-dan.csv`, warns
when carry and launch jump mid-club (a likely missed club switch), and
prints the per-club report the analysis is drafted from. The skill then
appends the `Session`, writes the post, runs `npx astro check`, and pushes.
