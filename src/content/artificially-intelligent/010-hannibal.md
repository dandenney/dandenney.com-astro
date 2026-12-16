---
title: "010 - Hannibal Cinematic Fan Study"
pubDate: '2026-07-10'
summary: Scroll-driven Next.js and React Three Fiber fan study of NBC's Hannibal built around a procedural 3D candlelit dining room
githubPath: '010-hannibal'
tags: ['nextjs', 'threejs', '3d', 'scroll']
---

An unofficial, non-commercial fan study of NBC's *Hannibal* (2013–2015), built as a Next.js + React Three Fiber scroll experience around a procedural 3D dining room. Because it's a full Next.js app rather than a static HTML file, the source lives in [the GitHub folder](https://github.com/dandenney/artificially-intelligent/tree/main/010-hannibal).

## Structure & aesthetic

- **Candlelit chamber lane**: Dark oxblood, charcoal, bone, and amber candlelight with Cormorant Garamond display serif and Manrope UI labels — deliberately avoiding horror clichés.
- **Procedural 3D scene (no GLTF assets)**: Table, linen runner, six lathe wine-glass place settings, four flickering candles with real point lights and additive halos, a centerpiece that grows into an antler forest from merged `TubeGeometry` curves, and two chairs (with the near chair pulling back in the finale).
- **Five chapters + archive routes**: Scroll-driven homepage chapters (*The Invitation*, *The Minds*, *The Table*, *The Art of Presentation*, *The Transformation*, and *Finale*), backed by typed JSON data and dedicated `/characters`, `/episodes`, `/visuals`, `/music`, `/theories`, and `/about` routes with spoiler controls off by default.
