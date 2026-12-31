---
name: sync-factory
description: Sync newly shipped Possibility Factory projects onto dandenney.com/factory and verify live pages and OG images.
---

# Sync Possibility Factory to dandenney.com/factory

Use this skill after a project ships in `dandenney/the-possibility-factory` to publish and verify its showcase entry on `dandenney.com/factory`.

## Steps

1. Trigger the sync workflow:
   ```bash
   gh workflow run sync-factory.yml -R dandenney/dandenney.com-astro
   ```
2. Wait for the workflow run to finish (`gh run list -R dandenney/dandenney.com-astro --workflow=sync-factory.yml --limit 1`).
3. Verify the generated entry in `src/content/factory/<slug>.md`:
   - Confirm no raw markdown links appear in the summary/intro (renders as plain text on `/factory/`).
   - Confirm the cover image (`public/og.png` in the project or synced asset) loads cleanly.
4. Check the live page at `https://dandenney.com/factory/<slug>/` once Netlify finishes deploying.
5. Keep factory toys in the `factory` collection (never `tinkerings`) unless a standalone writeup is being published with `tinkering: <slug>`.
