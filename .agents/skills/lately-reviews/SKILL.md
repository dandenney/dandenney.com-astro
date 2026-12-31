---
name: lately-reviews
description: Run, debug, and tune the Lately Spotify music review pipeline on dandenney.com-astro (batch dispatch, branch sync, song redos, and voice rules).
---

# Lately Music Reviews Pipeline

Use this skill when generating, redoing, or fixing song reviews in `src/content/songs/` for the Heavy Rotation / Lately playlist.

## Dispatching a batch

Prefer dispatching the GitHub Actions workflow rather than running locally (repo secrets hold the Spotify and LLM API keys):

```bash
gh workflow run lately-reviews.yml -R dandenney/dandenney.com-astro -f backlog=25
```

To redo specific tracks (overwrites existing review files):

```bash
gh workflow run lately-reviews.yml -R dandenney/dandenney.com-astro -f spotify_ids="<id1>,<id2>"
```

## Branch rule (critical)

- The workflow opens or extends the `lately/reviews` PR and runs scripts from the `lately/reviews` branch, **not** `main`.
- Any fix to `scripts/lately/` or `docs/lately/stylepack.md` must also land on `lately/reviews` (merge `origin/main` into `lately/reviews` and push) before dispatching the next batch.
- Keep reviews going through the `lately/reviews` PR while voice tuning continues.

## Editorial & voice rules

- Treat each review as **documentation of a song**: the track, its background/context, verified lyrics and their meaning, over a generic personality-driven take.
- Always lean into the emotional core of the song.
- Keep `docs/lately/stylepack.md` neutrally worded without private personal details.
