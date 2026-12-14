/* FIG. 1 — Assembly
 * Scroll-scrubbed exploded view. One progress value t (0..1) drives everything:
 *   0.00–0.05  hero, assembled
 *   0.05–0.47  parts lift off, top first: onions, relish, ketchup, mustard, frank
 *   0.47–0.60  full explosion, hold
 *   0.60–0.95  reassembly in reverse: frank goes home first, onions last
 */
(() => {
  "use strict";

  // ---------------------------------------------------------------- config

  // Alignment corrections, in source-canvas px (2496 x 1664) and scale about
  // the canvas centre. The alignment check found every layer, including the
  // regenerated 02-frank, at offset 0,0 and scale 1.00, so these are identity.
  // Keep them here rather than editing PNGs if a layer is ever re-exported.
  const LAYER_FIX = {
    bun:     { scale: 1, dx: 0, dy: 0 },
    frank:   { scale: 1, dx: 0, dy: 0 },
    mustard: { scale: 1, dx: 0, dy: 0 },
    ketchup: { scale: 1, dx: 0, dy: 0 },
    relish:  { scale: 1, dx: 0, dy: 0 },
    onions:  { scale: 1, dx: 0, dy: 0 },
  };
  // The shipped PNGs are a crop of the source canvas: x 207–2262, y 235–1443,
  // resized to 1600 x 941 (all layers cropped by the same box).
  const CROP = { w: 2055, h: 1208 };
  const AR = 1600 / 941;

  // anchor: where the leader line touches the part (fraction of the stage box)
  // dist:   resting height at full explosion, in stage heights
  // out/back: scroll windows for lift-off and return
  const PARTS = [
    { id: "bun",     no: "01", anchor: [0.150, 0.640], side: "L", dist: 0 },
    { id: "frank",   no: "02", anchor: [0.900, 0.330], side: "R", dist: 0.66, out: [0.33, 0.47], back: [0.60, 0.70] },
    { id: "mustard", no: "03", anchor: [0.300, 0.540], side: "L", dist: 0.97, out: [0.26, 0.38], back: [0.66, 0.76] },
    { id: "ketchup", no: "04", anchor: [0.745, 0.300], side: "R", dist: 1.25, out: [0.19, 0.31], back: [0.72, 0.82] },
    { id: "relish",  no: "05", anchor: [0.300, 0.700], side: "L", dist: 1.74, out: [0.12, 0.24], back: [0.78, 0.88] },
    { id: "onions",  no: "06", anchor: [0.690, 0.330], side: "R", dist: 2.16, out: [0.05, 0.17], back: [0.84, 0.95],
      spin: -4, spread: 0.05 },
  ];
  const T_FULL = 0.535;          // a moment of total explosion
  const D = Math.max(...PARTS.map(p => p.dist));
  // assembled content bounds within the stage box (from the alpha channels)
  const BOUNDS = { x0: 0.08, x1: 0.94, y0: 0.12, y1: 0.96 };

  // ---------------------------------------------------------------- dom

  const $ = (s, r = document) => r.querySelector(s);
  const sheet = $("#sheet");
  const stage = $("#stage");
  const leaders = $("#leaders");
  const markersEl = $("#markers");
  const calloutsEl = $("#callouts");
  const figTitle = $("#figTitle");
  const figSheet = $("#figSheet");
  const hint = $("#hint");
  const SVGNS = "http://www.w3.org/2000/svg";

  const params = new URLSearchParams(location.search);
  const DEBUG = params.has("debug");
  const FORCE_T = params.has("t") ? Math.min(1, Math.max(0, parseFloat(params.get("t")) || 0)) : null;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const mobileMQ = matchMedia("(max-width: 760px)");

  for (const p of PARTS) {
    p.layer = $(`.layer[data-part="${p.id}"]`, stage);
    p.img = $("img", p.layer);
    p.callout = $(`.callout[data-part="${p.id}"]`, calloutsEl);
    p.callout.dataset.side = p.side;

    p.path = document.createElementNS(SVGNS, "path");
    p.path.setAttribute("pathLength", "1");
    p.path.style.strokeDasharray = "1 1";
    leaders.appendChild(p.path);

    p.marker = document.createElement("div");
    p.marker.className = "marker";
    p.marker.dataset.part = p.id;
    p.marker.innerHTML = `<span>${p.no}</span>`;
    markersEl.appendChild(p.marker);

    const fix = LAYER_FIX[p.id];
    if (fix.dx || fix.dy || fix.scale !== 1) {
      p.img.style.transform =
        `translate(${(fix.dx / CROP.w) * 100}%, ${(fix.dy / CROP.h) * 100}%) scale(${fix.scale})`;
    }
    p.lastShadow = "";
  }
  const byId = Object.fromEntries(PARTS.map(p => [p.id, p]));

  // ---------------------------------------------------------------- math

  const clamp01 = x => (x < 0 ? 0 : x > 1 ? 1 : x);
  const seg = (t, [a, b]) => clamp01((t - a) / (b - a));
  const ease = x => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2); // cubic in-out
  const lerp = (a, b, k) => a + (b - a) * k;

  // per-part lift 0..1 at progress t
  function lift(p, t) {
    if (!p.out) return 0;
    return ease(seg(t, p.out)) - ease(seg(t, p.back));
  }
  // leader/label reveal 0..1. The bun "separates" when the frank leaves it.
  function reveal(p, f, fFrank) {
    if (p.id === "bun") return clamp01((fFrank - 0.55) / 0.45);
    return clamp01((f - 0.3) / 0.7);
  }

  // ---------------------------------------------------------------- layout

  const L = {}; // layout cache

  function layout() {
    const vw = sheet.clientWidth;
    const vh = sheet.clientHeight;
    const mobile = mobileMQ.matches;
    L.vw = vw; L.vh = vh; L.mobile = mobile;
    L.dir = mobile ? [0, -1] : [-0.16, -1];

    let w;
    if (mobile) w = Math.min(vw * 0.94, 560);
    else w = Math.min(vw * 0.62, (vh - 200) * AR, 1180);
    const h = w / AR;
    L.w = w; L.h = h;
    stage.style.width = `${w}px`;
    stage.style.height = `${h}px`;

    // hero centre
    L.cx = vw / 2;
    L.cy0 = mobile ? vh * 0.44 : vh / 2 + 6;

    // exploded fit
    const contentH = (BOUNDS.y1 - BOUNDS.y0 + D) * h;
    const contentW = (BOUNDS.x1 - BOUNDS.x0) * w + Math.abs(L.dir[0]) * D * h;
    let top, bottom;
    if (mobile) {
      // stage sits above the stacked callout list
      for (const p of PARTS) p.callout.style.cssText = "";
      const listTop = calloutsEl.getBoundingClientRect().top - sheet.getBoundingClientRect().top;
      top = 64; bottom = listTop - 14;
      L.sExp = Math.min(1, (bottom - top) / contentH, (vw - 24) / contentW);
    } else {
      const LW = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--label-w")) || 272;
      L.LW = LW;
      top = 72; bottom = vh - 84;
      const sY = (bottom - top) / contentH;
      const sX = (vw - 2 * (LW + 44 + 48)) / contentW;
      L.sExp = Math.min(1, sY, sX);
    }
    // content centre sits 0.04h below stage centre at full explosion (see BOUNDS)
    const yMid = ((BOUNDS.y0 - D) + BOUNDS.y1) / 2 - 0.5 + D / 2;
    L.cy1 = (top + bottom) / 2 - L.sExp * yMid * h;

    leaders.setAttribute("viewBox", `0 0 ${vw} ${vh}`);

    if (!mobile) placeCallouts();
  }

  // place labels once, at their fully exploded positions; leaders track the parts
  function placeCallouts() {
    const { vw, vh, LW } = L;
    const st = frame(T_FULL);
    // exploded content box, horizontally
    let xMin = Infinity, xMax = -Infinity;
    for (const k of [0, D]) {
      const ox = L.dir[0] * k * L.h + st.K[0];
      xMin = Math.min(xMin, st.cx + st.s * ((BOUNDS.x0 - 0.5) * L.w + ox));
      xMax = Math.max(xMax, st.cx + st.s * ((BOUNDS.x1 - 0.5) * L.w + ox));
    }
    const leftX = Math.max(40, Math.min(xMin - 40 - LW, vw * 0.5 - LW - 40));
    const rightX = Math.min(vw - 40 - LW, Math.max(xMax + 40, vw * 0.5 + 40));

    for (const side of ["L", "R"]) {
      const list = PARTS.filter(p => p.side === side)
        .map(p => ({ p, y: anchorAt(p, st)[1] - 26, h: p.callout.offsetHeight }))
        .sort((a, b) => a.y - b.y);
      let prev = 64 - 18;
      for (const it of list) { it.y = Math.max(it.y, prev + 18); prev = it.y + it.h; }
      const over = prev - (vh - 96);
      if (over > 0) for (const it of list) it.y -= over;
      for (const it of list) {
        const x = side === "L" ? leftX : rightX;
        it.p.lx = x; it.p.ly = Math.round(it.y);
        it.p.edgeX = side === "L" ? x + LW : x;
        it.p.callout.style.transform = `translate(${Math.round(x)}px, ${it.p.ly}px)`;
      }
    }
  }

  // full state for progress t (no DOM writes)
  function frame(t) {
    const f = {};
    let M = 0;
    for (const p of PARTS) { f[p.id] = lift(p, t); M = Math.max(M, f[p.id] * p.dist); }
    const g = D ? M / D : 0;
    const s = lerp(1, L.sExp, g);
    const cy = lerp(L.cy0, L.cy1, g);
    const K = [-L.dir[0] * M * L.h / 2, -L.dir[1] * M * L.h / 2];
    return { t, f, g, s, cx: L.cx, cy, K };
  }

  function layerOffset(p, st) {
    const k = st.f[p.id] * p.dist * L.h;
    return [L.dir[0] * k, L.dir[1] * k];
  }

  function anchorAt(p, st) {
    const f = st.f[p.id];
    let ax = (p.anchor[0] - 0.5) * L.w;
    let ay = (p.anchor[1] - 0.5) * L.h;
    if (p.spin) {
      const r = (p.spin * f * Math.PI) / 180, sc = 1 + p.spread * f;
      const c = Math.cos(r), s = Math.sin(r);
      [ax, ay] = [(ax * c - ay * s) * sc, (ax * s + ay * c) * sc];
    }
    const [ox, oy] = layerOffset(p, st);
    return [st.cx + st.s * (ax + ox + st.K[0]), st.cy + st.s * (ay + oy + st.K[1])];
  }

  // ---------------------------------------------------------------- render

  let lastFig = "";
  function render(t) {
    const st = frame(t);
    stage.style.transform =
      `translate(${st.cx - L.w / 2}px, ${st.cy - L.h / 2}px) scale(${st.s}) translate(${st.K[0]}px, ${st.K[1]}px)`;

    const fFrank = st.f.frank;
    for (const p of PARTS) {
      const f = st.f[p.id];
      const [ox, oy] = layerOffset(p, st);
      let tf = `translate(${ox}px, ${oy}px)`;
      if (p.spin) tf += ` rotate(${p.spin * f}deg) scale(${1 + p.spread * f})`;
      p.layer.style.transform = tf;

      // soft shadow that grows as the part lifts (the split layers lost theirs)
      let sh;
      if (p.id === "bun") sh = "drop-shadow(0 14px 16px rgba(30,42,68,.24))";
      else {
        const q = Math.round(f * 40) / 40; // quantise to avoid re-rasterising every frame
        sh = `drop-shadow(0 ${(3 + 30 * q).toFixed(1)}px ${(3 + 20 * q).toFixed(1)}px rgba(30,42,68,${(0.24 - 0.08 * q).toFixed(3)}))`;
      }
      if (sh !== p.lastShadow) { p.img.style.filter = sh; p.lastShadow = sh; }

      // leader + label
      const r = DEBUG ? 1 : reveal(p, f, fFrank);
      const [x, y] = anchorAt(p, st);
      p.marker.style.transform = `translate(${x}px, ${y}px)`;
      p.marker.style.opacity = clamp01(r * 3);

      if (L.mobile) {
        p.callout.style.opacity = 0.18 + 0.82 * clamp01((r - 0.2) / 0.8);
      } else {
        const elbow = p.side === "L" ? p.edgeX + 24 : p.edgeX - 24;
        p.path.setAttribute("d", `M${x.toFixed(1)} ${y.toFixed(1)}L${elbow.toFixed(1)} ${p.ly}L${p.edgeX.toFixed(1)} ${p.ly}`);
        p.path.style.strokeDashoffset = (1 - clamp01(r / 0.7)).toFixed(4);
        const lab = clamp01((r - 0.55) / 0.45);
        p.callout.style.opacity = lab;
        p.callout.style.visibility = lab > 0 ? "visible" : "hidden";
        p.callout.style.setProperty("--shelf", clamp01((r - 0.6) / 0.4).toFixed(3));
      }
    }
    if (L.mobile) calloutsEl.style.opacity = clamp01(st.g * 4);
    else calloutsEl.style.opacity = "";

    const fig = st.g > 0.5 ? "FIG. 1A — EXPLODED VIEW" : "FIG. 1 — ASSEMBLY";
    if (fig !== lastFig) {
      figTitle.textContent = fig;
      figSheet.textContent = st.g > 0.5 ? "SHEET 1A OF 2" : "SHEET 1 OF 2";
      lastFig = fig;
    }
    hint.style.opacity = clamp01(1 - t / 0.035);
  }

  // ---------------------------------------------------------------- focus

  for (const p of PARTS) {
    const on = () => { if (reveal(p, lift(p, current()), lift(byId.frank, current())) > 0.9) stage.dataset.focus = p.id; };
    const off = () => { delete stage.dataset.focus; };
    p.callout.addEventListener("mouseenter", on);
    p.callout.addEventListener("focus", on);
    p.callout.addEventListener("mouseleave", off);
    p.callout.addEventListener("blur", off);
  }

  // ---------------------------------------------------------------- drive

  const state = { t: 0 };
  const current = () => state.t;
  const isStatic = () => reduced.matches;

  function refresh() {
    layout();
    render(isStatic() ? T_FULL : state.t);
  }

  function start() {
    refresh();
    if (isStatic()) { state.t = T_FULL; return; }

    const section = $("#explode");
    if (FORCE_T !== null) {
      const top = section.offsetTop;
      window.scrollTo(0, top + FORCE_T * (section.offsetHeight - innerHeight));
    }

    if (window.gsap && window.ScrollTrigger) {
      gsap.registerPlugin(ScrollTrigger);
      gsap.to(state, {
        t: 1,
        ease: "none",
        onUpdate: () => render(state.t),
        scrollTrigger: {
          trigger: section,
          start: "top top",
          end: "bottom bottom",
          scrub: FORCE_T !== null ? true : 0.6,
        },
      });
      ScrollTrigger.addEventListener("refresh", () => { layout(); render(state.t); });
    } else {
      // CDN unavailable: same choreography, unsmoothed
      const onScroll = () => {
        const r = section.getBoundingClientRect();
        state.t = clamp01(-r.top / (r.height - innerHeight));
        render(state.t);
      };
      addEventListener("scroll", onScroll, { passive: true });
      addEventListener("resize", onScroll);
      onScroll();
    }
  }

  let rz;
  addEventListener("resize", () => { cancelAnimationFrame(rz); rz = requestAnimationFrame(refresh); });
  mobileMQ.addEventListener("change", refresh);
  reduced.addEventListener("change", () => location.reload());

  // fonts change label heights, which changes label placement
  start();
  if (document.fonts) document.fonts.ready.then(() => { layout(); render(state.t); });
})();
