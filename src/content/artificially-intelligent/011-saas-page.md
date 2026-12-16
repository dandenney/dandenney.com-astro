---
title: "011 - SaaS Pricing Page"
pubDate: '2026-12-14'
summary: Unofficial DataCamp pricing page redesign using OKLCH color tokens, an animated canvas learning curve, unequal plan spans, and an odometer billing toggle
githubPath: '011-saas-page'
tags: ['pricing', 'canvas', 'oklch', 'conversion']
---

**[See the live page](/experiments/011-saas-page/index.html)**

An unofficial redesign study of DataCamp's pricing page built as a single self-contained `index.html` (Tailwind CDN, no build step), aiming for a conversion-focused layout that breaks out of the standard three-equal-cards SaaS template.

## Signature moves

- **Palette & type**: OKLCH tokens anchored in deep tinted night-navy and electric green (~35% surface share), paired with Bricolage Grotesque display type and Spline Sans Mono for tabular prices, terminal prompts, and data labels.
- **Hero & layout**: Progressive-draw canvas "learning curve" with three seeded ascending polylines and a typed SQL prompt; deliberately unequal 3/5/4 column plan cards with Premium outdented vertically and Enterprise as a horizontal band.
- **Micro-interactions**: Sliding annual/monthly billing toggle with a 450ms `easeOutQuint` price odometer tween, outcomes as a bordered `dt`/`dd` ledger instead of stat cards, and smooth `grid-template-rows` FAQ accordions.
