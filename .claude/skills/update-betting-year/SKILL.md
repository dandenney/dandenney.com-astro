---
name: update-betting-year
description: Refresh the 2026 betting year-in-review post (src/content/posts/general/a-year-of-betting-experiments.mdx) on its PR branch until it publishes in March 2027. Rebases on main for the latest ledgers, diffs the stats snapshot, flags sentences the data no longer supports, researches new milestones in Obsidian, and logs findings worth writing about. Use when Dan says "update the betting year post", "refresh the wrap-up", or runs /update-betting-year.
---

# Update the betting year-in-review

The post lives on the branch `post/betting-year-2026` as an open PR. It does **not** go to `main` until Dan says it's ready. This is the explicit exception to the repo's commit-to-main rule: commit and push to the PR branch only.

Every number in the post is computed at build time from the ledgers (`src/data/betting/yearInReview.ts`). The bets keep landing on `main` (auto-settle, `/log-rithmm`, `/settle-rithmm-picks`), so most of an update is pulling `main` in and checking that the prose still matches what the numbers say.

## Files

| File | Role |
| --- | --- |
| `src/content/posts/general/a-year-of-betting-experiments.mdx` | The post. `{expressions}` are live; `{/* TODO(dan) */}` are scaffolds for Dan |
| `src/data/betting/yearInReview.ts` | All derivations. `eras` is the only hand-maintained data |
| `src/components/posts/betting-year/*.astro` | Stats, BankrollChart, NetBars, Dumbbell |
| `scripts/betting-year/snapshot.mjs` | Dumps every number plus claim checks |
| `docs/betting-year/snapshot.json` | The last committed snapshot (the diff baseline) |
| `docs/betting-year/FINDINGS.md` | Running log of findings and suggestions for Dan |
| `/Users/dandenney/Documents/claw/Writing/Betting Experiment Timeline.md` | Dan's source timeline (read only) |
| `/Users/dandenney/Documents/claw/Betting/Agents/Hermes/{Daily,Analysis}/` | Daily notes and season reviews (read only) |

## Steps

### 1. Get the branch current

```bash
git fetch origin
git switch post/betting-year-2026
git rebase origin/main
```

Conflicts can only come from files this branch touches; the ledgers are never edited here. If a rebase conflicts in anything else, stop and ask. Push with `git push --force-with-lease` (rebased branch). Never force-push `main`.

### 2. Diff the numbers

```bash
cp docs/betting-year/snapshot.json /private/tmp/betting-year-prev.json   # or the session scratchpad
node scripts/betting-year/snapshot.mjs > /private/tmp/betting-year-next.json
```

Compare `asOf`, `headline`, `bySport`, `byMarket`, `confidence`, `receptionSplit`, `jev`, `monthly`. Note anything that moved meaningfully: new high or low, a market crossing zero, a sport added (MLB returns late March; March Madness would mean NCAAB, which needs a new `sport` value upstream before it shows here), a record flipping.

### 3. Fix broken claims

The script prints any claim in `claims` that no longer holds. For each one, find the sentence under the named section and fix it:

- **In a section Dan has rewritten** (no `TODO(dan)` marker, and the wording isn't the original draft): don't rewrite his prose. Add `{/* CHECK(dan): <claim id> no longer holds: <one-line why, with numbers> */}` right above the sentence, and list it in the PR comment.
- **In draft prose** (still has the `TODO(dan): this section is drafted from the data` marker, or is the original wording): rewrite the sentence to match the data.
- If a claim is gone for good, delete or change its check in `snapshot.mjs` in the same commit so the next run is clean. If you add an interpretive sentence, add a check for it.

### 4. Research what happened since the last `asOf`

- Reread the Obsidian timeline note (its `updated:` date tells you if Dan changed it).
- List Hermes daily notes and analyses newer than the previous `asOf`. Read the analyses in full; skim dailies for strategy changes, new rules, vetoes, line-move removals, concentration calls.
- `git log origin/main --since=<prev asOf> -- src/data/rithhmmPicks.ts src/data/martingaleBets.ts` for the shape of recent activity.

A new milestone (a rule change, a new sport, a season review, a new bankroll convention) goes in the post's Timeline section, above the `{/* TIMELINE ... */}` marker, in the same `- **Month D:** sentence.` format. A real strategy change also gets an entry in `eras` (start date, short label that fits a band, one-line detail).

### 5. Log findings for Dan

Append a dated entry to `docs/betting-year/FINDINGS.md`: what changed, anything surprising, and any figure or section you'd suggest adding. Be concrete (numbers, dates, sample sizes) and say when a sample is too small to mean much. These are suggestions, not prose for the post. Dan writes the post.

### 6. Verify

- `fnm exec --using=22 npx astro check` (the 2 `js-yaml` errors in `scripts/ui/` are pre-existing).
- Start `yarn dev` and screenshot the post at 1100px and 390px (headless Chrome works: `~/Library/Caches/ms-playwright/chromium_headless_shell-*/chrome-headless-shell-mac-arm64/chrome-headless-shell --window-size=1100,11000 --screenshot=...`). Look at the bankroll chart for label collisions after new data, and the NetBars for new rows.

### 7. Ship to the PR

```bash
node scripts/betting-year/snapshot.mjs --write
git add docs/betting-year src/data/betting src/components/posts/betting-year src/content/posts/general/a-year-of-betting-experiments.mdx scripts/betting-year src/styles/betting-year.css
git commit -m "chore(betting-year): refresh through <asOf>"
git push --force-with-lease
```

Then leave a short PR comment with `gh pr comment`: data through date, headline net, claims flagged for Dan, and the new FINDINGS entry in one or two lines.

## Rules

- Never edit the ledgers from this branch. Data fixes go to `main` through the normal skills.
- No em dashes in anything that might end up in Dan's prose.
- Don't change `pubDate` or mark the PR ready. In March 2027 (the experiment's one-year mark is March 9), ask Dan whether to do the final pass: settle the last data, remove `TODO`/`CHECK` comments he's resolved, set the real `pubDate`, add a thumbnail, and mark the PR ready.
- Keep the DraftKings branch separate from the shared bankroll everywhere, per the timeline's cautions.
