---
title: "013 - Generative UI Case File"
pubDate: '2026-12-14'
summary: Working simulation of streaming JSON-spec generative UI over true-crime case corpora with reference-only MapLibre mapping and client-side haversine distances
githubPath: '013-gen-ui'
tags: ['gen-ui', 'maplibre', 'rag', 'true-crime']
---

**[See the live page](/experiments/013-gen-ui/index.html)**

A working client-side simulation of generative UI over true-crime case files, structured around a "series of individual RAGs" model: load a self-contained case corpus (people, events, markers, lines, sources), ask a question, and watch a local planner stream a JSON UI spec whose catalog components render progressively as each node closes.

## How it works

- **Two bundled corpora**: Jodi Huisentruit (1995, Mason City) and Long Island (1993–2024), with no external API calls required — swapping the local planner for an LLM keeps the corpus, schema, wire format, and renderer identical.
- **Generative mapping by reference**: The `map` catalog component can only reference marker and line IDs from the loaded corpus; coordinates never come from the model, preventing hallucinated pins on real cases.
- **MapLibre GL + haversine**: Renders dark Carto raster tiles (tokenless) with color-coded trace, charge, and conviction lines, and computes last-seen-to-found distances client-side.
