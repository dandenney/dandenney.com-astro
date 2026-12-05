Import a SkyTrak shot CSV and publish a Ball Flight session post. Arguments: the CSV path from the video extractor, then optional free text with club splits and Dan's note, e.g.

`/add-golf-shots ~/Repos/video-screenshot-data-extractor/data/dan-december-11.csv shots 1-30 9i, 31-60 6i. notes: felt rushed on the 6s`

Read `docs/golf/SHOT-DATA.md` first. It holds every rule this command applies.

## Step 1: Work out the inputs

From `$ARGUMENTS`:
- **CSV path.** Only import files Dan names. Never pick up `misty-*` files on your own.
- **Date.** The extractor names files `<name>-<month>-<day>.csv` with no year. Use the current year unless that date would be in the future, then the previous year. If the filename doesn't parse, ask.
- **Club splits** like "shots 1-30 9i, 31-60 6i" become `--clubs "1-30:9i,31-60:6i"`.
- **Note.** Anything Dan says about how it felt is his note. Keep it verbatim (fix only obvious typos). No note is fine.
- **Venue.** `golftec-nashville-west` unless told otherwise. `kind` is `practice` unless he mentions a coach (`lesson`).

## Step 2: Import

```
fnm exec --using=$(cat .nvmrc) yarn -s golf:shots <csv> --date YYYY-MM-DD [--clubs "..."]
```

It writes `src/data/golf/shots/<date>-dan.csv` and prints a JSON report.

- **Exit 2 (`possibleMissedSwitch`)**: a club's carry and launch shift partway through, which usually means the screen wasn't switched. Ask Dan which shots were which club (the shot number is approximate), then rerun with `--clubs ... --force`.
- **`warnings`**: arithmetic mismatches (`club_path + face_to_path != face_to_target`) or blank fields mean an extractor misread. Mention them in the summary; don't hand-edit the CSV unless Dan gives the right value.

## Step 3: Append the session

In `src/data/golf/sessions.ts`, append with the next sequential `id` (append only):

```ts
{
  id: <next>,
  player: "dan",
  date: "YYYY-MM-DD",
  venueSlug: "golftec-nashville-west",
  kind: "practice",
  focus: "<clubs hit, short>",
  shotFile: "YYYY-MM-DD-dan.csv",
  clubs: [],
},
```

`clubs` stays empty; it is derived from the CSV.

## Step 4: Write the post

`src/content/golf-sessions/YYYY-MM-DD.md`:

```md
---
title: "<short, specific, from the data>"
sessionId: <id>
summary: "<one or two sentences: the headline numbers>"
pubDate: <today>
bayNote: "<Dan's note verbatim, omit the key if none>"
aiGenerated: true
---

<analysis>
```

Draft the analysis from the import report only, following "Writing the analysis" in `docs/golf/SHOT-DATA.md`:
- Lead with contact and green counts per club.
- Use the report's `previous` block to compare with the last session for each club, and read the other posts in `src/content/golf-sessions/` for running patterns ("third session in a row missing left").
- Use `contactMisses` for hedged mishit reads, `halves` for in-session drop-off, `shape` for why solid shots miss where they do.
- Round numbers the way the page shows them (whole yards for carry), so prose and page agree.
- Never put feelings or intent in Claude's voice; that is the `bayNote`.
- No em dashes. Short `##` sections. End with "What to watch next time".

## Step 5: Verify and ship

1. `npx astro check` (the two `js-yaml` errors in `scripts/ui/` predate this).
2. `graphify update .`
3. Commit straight to `main`, staging the CSV, the session, and the post: `feat(golf): log <venue> shot session <date>`. Push.

## Step 6: Summary

Per club: green X of N, solid count, stock carry, and the change since last time. Link `/golf/sessions/<date>`. Mention any warnings and say whether a note was included, so Dan knows if he wants to add one.
