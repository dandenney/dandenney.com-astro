---
title: "015 - Exploded Hot Dog"
pubDate: '2026-12-14'
summary: An exploded-view engineering drawing of a food-court hot dog, scrubbed by scroll, built from image layers split out of a single photo
githubPath: '015-nano-banana-dog'
tags: ['nano-banana', 'gsap', 'scroll', 'images']
---

When I first was getting into generative AI, images were the magic. I spent hours in Midjourney and had my own baseline prompt for checking styles. I've fallen out of that with all of the other fun, but Nano Banana 3 shipped something that I had to try: [transparency and layers](https://arstechnica.com/ai/2026/12/google-unveils-nano-banana-3-image-model-supporting-transparency-and-layers/?utm_source=chatgpt.com).

The Costco hotdog is a beloved thing in this household and it seemed perfect: an exploded-view diagram, like you'd find in an engineering manual, but for the $1.50 hot dog. Deliciously cheap, with four toppings.

<video class="full-to-half-bleed" src="/experiments/015-nano-banana-dog/scroll.mp4" poster="/experiments/015-nano-banana-dog/poster.webp" autoplay muted loop playsinline width="1280" height="800" aria-label="Scrolling the page: the hot dog's onions, relish, ketchup, mustard and frank lift off one by one with labeled callouts, then reassemble."></video>
<small>Claude made this video for a demo, which I don't know how I would have done so smoothly on my own</small>

**[See the live page](/experiments/015-nano-banana-dog/index.html)**. It's a scroll piece, so it's best on a laptop screen or larger.

## Making the images

I started in Claude, which wrote up a plan for the images: generate the whole hot dog as one flat picture, then split that picture into six layers. Because every layer comes from the same image, they should line up without any manual nudging, and the page only has to slide each one up or down.

These were the instructions:

<pre class="prompt">
How to make the images
Generate the whole hot dog first, as one flat image.
Split that image into 6 layers. All six come from the same picture, so they line up perfectly. Claude Code then just slides each one up or down to make the exploded view, with no manual lining up.
Make the background, a wide parts-list strip and a few loose topping bits as separate images.

Style block (paste this at the end of every prompt)
Style: high-end studio food photography, crisp and appetizing, soft overhead key light from upper left, subtle fill, gentle contact shadows only. Camera: 3/4 side view, 25° above horizontal, 85mm lens, no distortion. Exact colors: ketchup #C8281E, yellow mustard #E8B21A, sweet relish #5E8C2A, diced white onion #F4F1E8, toasted bun #D9A066. No logos, no text, no brand marks.

1. The assembled hot dog (master image)
A classic warehouse food-court hot dog, fully loaded and photographed on its own: a long steamed white bun, slightly squished and soft, cradling an oversized quarter-pound all-beef frank with a glossy, lightly split casing that runs past both ends of the bun. On top, in this order: a confident zigzag of ketchup down the full length, a parallel zigzag of yellow mustard, a generous spoonful of bright green sweet relish along one side, and a scattered heap of finely diced raw white onion over everything. Toppings look piled on by hand at a self-serve condiment station: abundant, slightly messy, a few onion cubes tumbling off. Isolated on a plain flat background #F3EEE3. Landscape 3:2, 2K.
[style block]

2. Split into layers (use image 1 as input)
Decompose this image into exactly 6 aligned full-canvas layers with transparent backgrounds, in back-to-front order:
1. bun (fill in the hidden interior of the bun where the frank sat)
2. frank (complete the full sausage, including hidden underside)
3. mustard zigzag only
4. ketchup zigzag only
5. relish only
6. diced onions only
Do not include the background. Keep every layer at original scale and position.

Before you continue, check one thing: the reviews say shadows and reflections were lost when the image is split. If the frank looks flat once it's lifted out, Claude Code can add a CSS drop-shadow to each layer.

3. Background (technical-manual paper)
Flat, front-on scan of an aged engineering drafting sheet: warm cream paper #F3EEE3, faint blueprint grid in navy #1E2A44 at 8% opacity, light paper grain, a soft coffee ring stain near the lower right corner, very subtle fold crease across the middle. Completely empty, no text, no diagrams, no objects. Landscape 16:9, 2K, then upscale to 4K.

4. Parts-list strip (8:1, layered SVG so the text stays editable)
An ultra-wide technical drawing title block, like the bottom strip of an engineering blueprint. Navy #1E2A44 ink lines on cream #F3EEE3. Six boxed cells, left to right, each containing a part number and name in condensed technical lettering: "01 BUN, STEAMED" / "02 FRANK, 1/4 LB ALL-BEEF" / "03 MUSTARD, YELLOW" / "04 KETCHUP" / "05 RELISH, SWEET" / "06 ONION, DICED, RAW". A small final cell reading "FIG. 1 — ASSEMBLY". Aspect ratio 8:1. Export as layered SVG with live text.

5. Loose topping bits (for particles and hover effects)
A sprite sheet of individual hot dog topping pieces, evenly spaced on a transparent background, no overlap: 12 single diced white onion cubes at varied angles, 8 small clumps of green sweet relish, 4 drips of ketchup, 4 drips of yellow mustard. Each piece sharp-edged and complete. Square 1:1, 2K, transparent PNG.
[style block]

For Claude Code: export the layers as 01-bun.png through 06-onions.png, and tell it the stack order is back-to-front. When it builds the page, a good scroll effect is for the toppings to lift off first, then the frank rises out of the bun. Each part's callout label from the parts list draws in with a leader line.
</pre>

Claude offered to write the Claude Code prompt next, but I already had questions, so I had it make the images itself instead. I still don't know how you know you're using Nano Banana 3, but at least when it reopened Gemini it wasn't asking to pick from the models for text generation.

With Claude's Chrome extension, it opened Gemini in my browser and worked through the steps there: it generated the master hot dog, asked for the six layers, and checked each cutout before moving on.

**It also caught a problem I may have missed**. Gemini added grill marks to the frank layer that aren't in the original, and the frank is the part people look at longest once the dog comes apart. So Claude asked Gemini to redo just that layer, matching the original's smooth, glossy casing. That's why the frank was regenerated on its own. 

In the end I only used the master, the six layers and the paper background. The parts-list strip and the topping sprite sheet didn't make it: the page builds its parts list in HTML and CSS so the text stays real, and the onions get their scatter from rotating and spreading the whole layer.

## Checking the layers

Because the frank was regenerated separately, the first thing I asked Claude Code to do was check that every layer still lined up with the master. It wrote a script that searched for the best offset and scale for each layer, comparing only the pixels you can actually see in the finished dog. Every layer, frank included, came back at a 0,0 offset and 1.00 scale. The plan's promise held up.

<img class="full-to-half-bleed" src="/experiments/015-nano-banana-dog/alignment-check.webp" alt="Alignment check: the six layers stacked, the stack with the master at 50% opacity, a difference map, and the frank's outline traced over the master" width="1155" height="798" loading="lazy">

The plan's warning held up too. The bright band in the difference map is the bun's shadow, which got lost in the split. On the page, each layer gets a CSS drop-shadow that grows as it lifts.

## The page prompt

<pre class="prompt">
Build a single-page "exploded view" landing page for a warehouse food-court hot dog, the kind of fan toy people share for laughs. Tone: a dead-serious engineering manual about a hot dog with four toppings.

## Assets (in ./assets)
- bg-paper.png: drafting paper background, 16:9
- 00-master.png: the assembled hot dog (reference / fallback)
- Layers, back to front: 01-bun.png, 02-frank.png, 03-mustard.png, 04-ketchup.png, 05-relish.png, 06-onions.png
All layers were split from 00-master.png and should share its canvas size and position.

## First: check alignment
Before building anything, check the pixel size of every layer against 00-master.png. Stack the six layers and compare them with the master (write a quick script, or render a debug page with the master at 50% opacity on top). If any layer is a different size or shifted, record the scale/offset fixes in a config object instead of editing the PNGs. 02-frank.png was regenerated separately, so look at it most closely. Show me the debug comparison before moving on.

## Scroll choreography (the whole point)
- Hero: the assembled dog, centered on the paper background, with a tiny title block: "FIG. 1 — ASSEMBLY".
- Pin the stage and scrub with scroll. Layers separate along an axis tilted to match the dog's 3/4 camera angle (mostly vertical, slight diagonal). Order: onions lift off first and scatter a little (each cube doesn't need to move separately; a slight rotation and spread of the whole layer is enough), then relish, ketchup, mustard, and finally the frank rises out of the bun. At full explosion, spread the layers evenly with breathing room.
- As each part separates, a leader line draws from it to a callout label in navy technical lettering: part number, name and a deadpan spec line. Examples:
  01 BUN, STEAMED — Structural housing. Load-bearing. Slightly squished by design.
  02 FRANK, 1/4 LB ALL-BEEF — Primary payload. Exceeds housing length on both ends. This is intentional.
  03 MUSTARD, YELLOW — Applied in sine wave. Amplitude non-negotiable.
  04 KETCHUP — Parallel sine wave. Do not cross the streams.
  05 RELISH, SWEET — Deployed laterally. One spoonful per unit.
  06 ONION, DICED, RAW — Distributed by hand. Some loss to table is expected.
  Write better ones if you can, in the same voice.
- Keep scrolling and it reassembles in reverse, then a final section: a parts-list title block (build it in HTML/CSS, not an image) with six cells plus "FIG. 1 — ASSEMBLY", and one closing line nodding to the famous $1.50 food-court combo price, unchanged for decades. No retailer names, logos or brand colors anywhere.

## Look
- Palette: paper #F3EEE3, ink navy #1E2A44, ketchup #C8281E, mustard #E8B21A, relish #5E8C2A, onion #F4F1E8, bun #D9A066. Use the condiment colors only as small accents (callout dots, hover states).
- Type: a condensed technical/monospace face for labels (e.g. IBM Plex Mono or JetBrains Mono for specs, Barlow Condensed for headings). No generic SaaS look: no gradients, no rounded cards, no emoji.
- The split layers lost their shadows. Give each layer a soft CSS drop-shadow that grows as it lifts, so the parts read as floating above the paper.
- Subtle extras: a faint registration mark in each corner and a revision box ("REV A — DO NOT EAT DRAWING").

## Tech
- Plain HTML/CSS/JS, one page. GSAP + ScrollTrigger from a CDN is fine.
- Responsive: on mobile, the explosion goes straight up and callouts stack below the stage instead of to the sides.
- Respect prefers-reduced-motion: show the fully exploded diagram, static, with all callouts visible.
- Lazy-load nothing above the fold. Compress PNGs if they're over ~1 MB each (keep the alpha channel).
- Run it locally and screenshot the hero, the full explosion and the mobile view so I can review them.
</pre>

## How it came out

<img class="full-to-half-bleed" src="/experiments/015-nano-banana-dog/hero-screenshot.webp" alt="The hero: the assembled hot dog on drafting paper with a FIG. 1 — ASSEMBLY title block" width="1440" height="900" loading="lazy">

<img class="full-to-half-bleed" src="/experiments/015-nano-banana-dog/explosion-screenshot.webp" alt="Full explosion: six parts spaced out vertically, each with a leader line to a labeled callout" width="1440" height="900" loading="lazy">

I asked for better spec lines, and a few of them landed. The prompt said "Do not cross the streams" for the ketchup, but the ketchup and mustard visibly cross in the photo, so it became "Streams will cross. This has been reviewed." The onion's "loss to table" now "has been budgeted."

On mobile, the parts go straight up, each one gets a numbered marker, and the callouts stack underneath:

<img src="/experiments/015-nano-banana-dog/mobile-screenshot.webp" alt="Mobile exploded view with numbered markers on each part and a stacked callout list below" width="390" height="844" loading="lazy" style="max-width: 320px; margin-inline: auto;">

And it ends with a parts list built in HTML and CSS, plus the only price that matters:

<img class="full-to-half-bleed" src="/experiments/015-nano-banana-dog/parts-list-screenshot.webp" alt="Parts-list title block with six part cells, FIG. 1 — ASSEMBLY, and the closing line: $1.50, unchanged since 1985" width="1440" height="900" loading="lazy">

This is such a fun time in web development. I used to have to create a running list of things to try out and decide which things were worth some time to dive in and figure out. Now, I can explore something in minutes and create a fun demo for most things I come across. The only blocker these days is my 5-hour and weekly limits.
