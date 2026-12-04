// humanity.zip: the animated initial, first ported from the v2 design (design/home-v2.html); the ornament is now a glory (see below).
/* Procedural initials: each one is grown from its seed (the line id), so it never changes. */
(() => {
  const NS = 'http://www.w3.org/2000/svg', S = 200, G = 100, U = S / G, R = 20; // R: the plate's corner radius (Lovish, 2026-12-04: "round the corners"); the rule and the clip follow it inward
  const css = getComputedStyle(document.documentElement);
  const INK = css.getPropertyValue('--ink').trim() || '#000000';
  const PAPER = css.getPropertyValue('--page').trim() || '#FFFFFF';
  const RED = css.getPropertyValue('--color-rubric').trim() || '#B3261E';
  const still = navigator.webdriver || /still/.test(location.search) || matchMedia('(prefers-reduced-motion: reduce)').matches;

  function seeded(str) {
    let h = 2166136261;
    for (const c of str) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); }
    let a = h >>> 0;
    return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  }
  const el = (tag, attrs, parent) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (parent) parent.appendChild(e); return e; };
  const f = (n) => n.toFixed(1);

  /* the letter, drawn small to find where ornaments may not go */
  function letterMask(letter, font, size, halo, weight = 400) {
    const raw = new Uint8Array(G * G);
    if (!letter) return { raw, x: 0, y: 0 };
    const cv = document.createElement('canvas'); cv.width = cv.height = G;
    const ctx = cv.getContext('2d'), k = G / S;
    ctx.font = `${weight} ${size * k}px ${font}`;
    const m = ctx.measureText(letter);
    const w = m.actualBoundingBoxLeft + m.actualBoundingBoxRight, h = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent;
    const x = (G - w) / 2 + m.actualBoundingBoxLeft, y = (G - h) / 2 + m.actualBoundingBoxAscent;
    ctx.fillText(letter, x, y);
    const d = ctx.getImageData(0, 0, G, G).data;
    const r = Math.ceil(halo / U), out = new Uint8Array(G * G);
    for (let i = 0; i < G * G; i++) raw[i] = d[i * 4 + 3] > 60;
    for (let y0 = 0; y0 < G; y0++) for (let x0 = 0; x0 < G; x0++) {
      if (!raw[y0 * G + x0]) continue;
      for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
        const xx = x0 + dx, yy = y0 + dy;
        if (xx >= 0 && yy >= 0 && xx < G && yy < G && dx * dx + dy * dy <= r * r) out[yy * G + xx] = 1;
      }
    }
    return { raw: out, x: x / k, y: y / k };
  }

  /* spatial hash so items keep their distance */
  function space() {
    const cell = 8, map = new Map();
    const key = (x, y) => (x / cell | 0) + ',' + (y / cell | 0);
    return {
      ok(x, y, r, gap) {
        for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) {
          const b = map.get(((x / cell | 0) + dx) + ',' + ((y / cell | 0) + dy));
          if (b) for (const o of b) if (Math.hypot(o.x - x, o.y - y) < o.r + r + gap) return false;
        }
        return true;
      },
      add(x, y, r) { const k = key(x, y); (map.get(k) || map.set(k, []).get(k)).push({ x, y, r }); }
    };
  }

  function star(cx, cy, r) {
    let d = '';
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * .42 : r;
      d += (i ? 'L' : 'M') + f(cx + Math.cos(a) * rr) + ' ' + f(cy + Math.sin(a) * rr);
    }
    return d + 'Z';
  }

  const STYLES = {
    night:   { field: INK,   frame: INK,  rule: PAPER, orn: PAPER, rib: INK,  letter: PAPER, font: "'Grenze Gotisch'", weight: 600, size: 158, halo: 7,  stars: true },
    rubric:  { field: PAPER, frame: INK,  rule: INK,   orn: PAPER, rib: INK,  letter: RED,   font: "'IM Fell DW Pica'",  size: 170, halo: 9,  hatch: true, rosettes: true, outline: INK, shadow: INK },
    stipple: { field: PAPER, frame: RED,  rule: null,  orn: RED,   rib: PAPER, letter: INK,  font: "'Grenze Gotisch'", weight: 600, size: 150, halo: 6,  stipple: true }
  };

  function grow(span) {
    const rand = seeded(span.dataset.seed), base = STYLES[span.dataset.style] || STYLES.night;
    const st = 'roman' in span.dataset ? { ...base, font: "'IM Fell DW Pica'", weight: 400, size: 172, halo: 8 } : base;
    const letter = span.dataset.letter, uid = 'i' + span.dataset.seed.replace(/[^a-z0-9]/gi, '');
    const svg = el('svg', { viewBox: `0 0 ${S} ${S}`, 'aria-hidden': 'true' });
    const defs = el('defs', {}, svg);
    const flt = el('filter', { id: uid + 'r', x: '-5%', y: '-5%', width: '110%', height: '110%' }, defs);
    el('feTurbulence', { type: 'fractalNoise', baseFrequency: '0.85', numOctaves: '2', seed: String(rand() * 999 | 0) }, flt);
    el('feDisplacementMap', { in: 'SourceGraphic', scale: '1' }, flt); // a lighter woodcut edge, so curves read clean
    const clip = el('clipPath', { id: uid + 'c' }, defs); el('rect', { x: 9, y: 9, width: S - 18, height: S - 18, rx: R - 8 }, clip);
    const g = el('g', { filter: `url(#${uid}r)` }, svg);

    // frame
    if (st.field === INK) el('rect', { x: 1, y: 1, width: S - 2, height: S - 2, rx: R, fill: INK }, g);
    else el('rect', { x: 2, y: 2, width: S - 4, height: S - 4, rx: R - 1, fill: PAPER, stroke: st.frame, 'stroke-width': st.stipple ? 1.4 : 3.2 }, g);
    if (st.rule) el('rect', { x: 7, y: 7, width: S - 14, height: S - 14, rx: R - 6, fill: 'none', stroke: st.rule, 'stroke-width': st.field === INK ? .9 : .8 }, g);

    const mask = letterMask(letter, st.font, st.size, st.halo, st.weight);
    const M = 13;
    const free = (x, y) => x > M && y > M && x < S - M && y < S - M && !mask.raw[(y / U | 0) * G + (x / U | 0)];
    const orn = el('g', { 'clip-path': `url(#${uid}c)` }, g);
    const sp = space(), anim = [];

    if (st.hatch) {
      let d = '';
      for (let y = 10; y < S - 9; y += 3.1) d += `M9 ${f(y)}H${S - 9}`;
      el('path', { d, stroke: INK, 'stroke-width': .55, fill: 'none' }, orn);
    }
    if (st.stipple) {
      const dots = el('g', { fill: RED }, orn);
      for (let i = 0; i < 3200; i++) {
        const x = M + rand() * (S - 2 * M), y = M + rand() * (S - 2 * M), r = .7 + rand() * 1.1;
        if (!free(x, y) || !sp.ok(x, y, r, 1.1)) continue;
        sp.add(x, y, r);
        const c = el('circle', { cx: f(x), cy: f(y), r: f(r) }, dots);
        anim.push({ node: c, t: .15 + rand() * .7, ox: x, oy: y });
      }
    }

    const twin = (make, x, y, t) => { // one ornament and its mirror image, each landing in its own moment, no bounce
      for (const side of [1, -1]) anim.push({ node: make(side), t: t + (side === 1 ? 0 : .08), ox: side === 1 ? x : S - x, oy: y, ease: 'cubic-bezier(.2, .8, .3, 1)' });
    };
    // A glory, not scrolls (Lovish, 2026-12-04: "less squiggley and more human / ai singularity vibes"). The rays of an
    // engraver's glory converge on one point behind the letter; orbit rings around it carry nodes, linked like a network.
    // Only straight lines and circles, mirrored left to right. Every mark stops where the letter's halo begins.
    const CX = S / 2, CY = S / 2, mir = (x) => S - x;
    const at = (r, a) => [CX + r * Math.sin(a), CY - r * Math.cos(a)]; // a: angle from the top, clockwise
    const runs = (pts, min = 7) => { // the free stretches of a line; stubs shorter than min points are dropped
      let d = '', cur = [];
      const flush = () => { if (cur.length >= min) d += 'M' + cur.map(([x, y]) => f(x) + ' ' + f(y)).join('L'); cur = []; };
      for (const p of pts) free(p[0], p[1]) ? cur.push(p) : flush();
      flush(); return d;
    };
    const clear = (x0, y0, x1, y1) => { for (let i = 0; i <= 24; i++) { const x = x0 + (x1 - x0) * i / 24, y = y0 + (y1 - y0) * i / 24; if (!free(x, y)) return false; } return true; };
    const lines = el('g', { fill: 'none', stroke: st.orn, 'stroke-linecap': 'round' }, orn);
    // Timing has its own seeded stream, so the drawing stays the same. Uneven on purpose: each mark keeps its own pace.
    const mo = seeded(span.dataset.seed + ':motion'), FALL = 'cubic-bezier(.55, 0, .8, .45)', SETTLE = 'cubic-bezier(.3, .7, .4, 1)';
    const draw = (d, w, t, dur, ease) => { if (d.includes('L')) anim.push({ node: el('path', { d, 'stroke-width': w }, lines), vine: true, t, dur, ease }); };
    // rays: a fine burst, every ray drawn from the edge inward; only the strong ones reach the point
    const N = 40; // fewer, heavier rays: at 50 px a 1-unit line is a quarter pixel and the draw cannot be seen
    for (let i = 0; i < N; i++) {
      const a = (i + .5) * Math.PI * 2 / N, strong = i % 2 === 0, pts = [];
      for (let r = 150; r >= (strong ? 12 : 46); r -= 1) pts.push(at(r, a));
      draw(runs(pts), strong ? 2.6 : 1.5, mo() * mo() * .9, 650 + mo() * 1100, FALL); // rays fall in, faster as they near the point
    }
    // orbits, each drawn from the top down both sides at once
    const RINGS = [38, 62, 84];
    RINGS.forEach((R, k) => {
      for (const side of [1, -1]) {
        const pts = []; for (let s = 0; s <= 180; s++) pts.push(at(R, side * s * Math.PI / 180));
        draw(runs(pts), 2, .5 + k * .15 + mo() * .25, 1300 + mo() * 700, SETTLE);
      }
    });
    // nodes on the orbits, seeded on the left and mirrored; each links to the nearest node on the next orbit out
    const nodes = RINGS.map((R, k) => {
      const n = [3, 5, 7][k], out = [];
      for (let j = 0; j < n; j++) {
        const a = (j + .5 + (rand() - .5) * .5) * Math.PI / n, [x, y] = at(R, -a);
        if (rand() < .8 && free(x, y) && free(mir(x), y)) out.push({ x, y, k });
      }
      return out;
    });
    const dots = el('g', {}, orn);
    nodes.forEach((ring, k) => ring.forEach((p) => {
      const next = (nodes[k + 1] || []).filter((q) => clear(p.x, p.y, q.x, q.y)).sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0];
      if (next) for (const m of [(x) => x, mir]) draw(`M${f(m(p.x))} ${f(p.y)}L${f(m(next.x))} ${f(next.y)}`, 1.6, 1.1 + mo() * .6, 500 + mo() * 500, SETTLE);
      twin((side) => {
        const x = side === 1 ? p.x : mir(p.x), g2 = el('g', {}, dots);
        el('circle', { cx: f(x), cy: f(p.y), r: 5, fill: st.field, stroke: st.orn, 'stroke-width': 1.8 }, g2);
        el('circle', { cx: f(x), cy: f(p.y), r: 2, fill: st.orn }, g2);
        return g2;
      }, p.x, p.y, .8 + k * .1 + mo() * .5);
    }));

    // the letter, set last so it sits on top
    if (letter) {
      const R = 4, cv = document.createElement('canvas'); cv.width = cv.height = S * R;
      const ctx = cv.getContext('2d');
      ctx.scale(R, R); ctx.font = `${st.weight || 400} ${st.size}px ${st.font}`; ctx.lineJoin = 'round';
      if (st.hatch) { ctx.strokeStyle = PAPER; ctx.lineWidth = 9; ctx.strokeText(letter, mask.x, mask.y); }
      if (st.shadow) { ctx.fillStyle = st.shadow; ctx.fillText(letter, mask.x + 3.2, mask.y + 3.2); }
      ctx.fillStyle = st.letter; ctx.fillText(letter, mask.x, mask.y);
      el('image', { href: cv.toDataURL(), x: 0, y: 0, width: S, height: S }, g);
    }
    span.appendChild(svg);
    return anim;
  }

  const shown = () => new Promise((done) => {
    const root = document.documentElement;
    if (!root.classList.contains('hold')) return done();
    new MutationObserver((_, o) => { if (!root.classList.contains('hold')) { o.disconnect(); done(); } }).observe(root, { attributes: true, attributeFilter: ['class'] });
  });

  function play(anim, base) {
    for (const a of anim) {
      if (a.vine) {
        const len = a.node.getTotalLength();
        a.node.style.strokeDasharray = len; a.node.style.strokeDashoffset = len;
        a.node.animate([{ strokeDashoffset: len }, { strokeDashoffset: 0 }], { duration: a.dur || 1500, delay: base + a.t * 1000, easing: a.ease || 'cubic-bezier(.22,1,.36,1)', fill: 'forwards' });
      } else {
        a.node.style.opacity = '';
        a.node.style.transformBox = 'view-box';
        a.node.style.transformOrigin = `${a.ox}px ${a.oy}px`;
        a.node.animate([{ transform: 'scale(0)', opacity: 0 }, { transform: 'scale(1)', opacity: 1 }], { duration: a.dur || 520, delay: base + 250 + a.t * 1300, easing: a.ease || 'cubic-bezier(.22,1,.36,1)', fill: 'backwards' });
      }
    }
  }

  Promise.all(["16px 'IM Fell DW Pica'"].map(x => document.fonts.load(x))).then(() => {
    const io = !still && 'IntersectionObserver' in window && new IntersectionObserver(es => es.forEach(e => {
      if (e.isIntersecting) { io.unobserve(e.target); play(e.target._anim, 0); }
    }), { threshold: .35 });
    document.querySelectorAll('.initial').forEach(span => {
      const anim = grow(span);
      if (!io) return;
      anim.forEach(a => { if (a.vine) { const l = a.node.getTotalLength(); a.node.style.strokeDasharray = l; a.node.style.strokeDashoffset = l; } else a.node.style.opacity = 0; });
      // The page fades in from its hold; draw only once it is shown, or the fade hides the start of the draw.
      if ('now' in span.dataset) shown().then(() => play(anim, 350));
      else { span._anim = anim; io.observe(span); }
    });
  });

})();
