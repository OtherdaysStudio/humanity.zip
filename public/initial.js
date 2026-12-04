// humanity.zip: the animated initial, ported 1:1 from the v2 design (design/home-v2.html). Lovish, 2026-12-04: "the H, use the animated version".
/* Procedural initials: each one is grown from its seed (the line id), so it never changes. */
(() => {
  const NS = 'http://www.w3.org/2000/svg', S = 200, G = 100, U = S / G;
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
    const clip = el('clipPath', { id: uid + 'c' }, defs); el('rect', { x: 9, y: 9, width: S - 18, height: S - 18 }, clip);
    const g = el('g', { filter: `url(#${uid}r)` }, svg);

    // frame
    if (st.field === INK) el('rect', { x: 1, y: 1, width: S - 2, height: S - 2, fill: INK }, g);
    else el('rect', { x: 2, y: 2, width: S - 4, height: S - 4, fill: PAPER, stroke: st.frame, 'stroke-width': st.stipple ? 1.4 : 3.2 }, g);
    if (st.rule) el('rect', { x: 7, y: 7, width: S - 14, height: S - 14, fill: 'none', stroke: st.rule, 'stroke-width': st.field === INK ? .9 : .8 }, g);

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

    // Scrolls, not vines (Lovish, 2026-12-04: "too squiggley than ornamental"). As on a woodcut initial: the left half is
    // grown from the seed and mirrored to the right; each scroll is a clean spiral that curls inward, with leaves at even steps.
    const HALF = S / 2 - 1.5, mir = (x) => S - x;
    const both = (x, y) => free(x, y) && free(mir(x), y);
    const scrolls = el('g', { fill: 'none', 'stroke-linecap': 'round' }, orn);
    const leaves = el('g', {}, orn);
    const spiral = (cx, cy, R, a0, dir) => {
      const pts = [], turns = 1.35, n = 56;
      for (let i = 0; i <= n; i++) {
        const t = i / n, th = a0 + dir * t * turns * Math.PI * 2, r = R * Math.pow(1 - .86 * t, 1.15);
        pts.push([cx + Math.cos(th) * r, cy + Math.sin(th) * r]);
      }
      return pts;
    };
    const leafPath = (bx, by, ang, L) => {
      const ux = Math.cos(ang), uy = Math.sin(ang), w = L * .46, mx = bx + ux * L * .5, my = by + uy * L * .5, px = -uy * w, py = ux * w;
      return `M${f(bx)} ${f(by)}Q${f(mx + px)} ${f(my + py)} ${f(bx + ux * L)} ${f(by + uy * L)}Q${f(mx - px)} ${f(my - py)} ${f(bx)} ${f(by)}Z`;
    };
    const twin = (make, x, y, t) => { // one ornament and its mirror image, grown together
      for (const side of [1, -1]) {
        const node = make(side);
        anim.push({ node, t, ox: side === 1 ? x : mir(x), oy: y });
      }
    };
    let placed = 0;
    for (const R of [30, 25, 21, 17, 14, 11, 9, 7, 5.5]) {
      for (let k = 0; k < 140 && placed < (st.stipple ? 5 : 14); k++) {
        const cx = M + R * .5 + rand() * (HALF - M - R), cy = M + R * .5 + rand() * (S - 2 * M - R);
        const a0 = rand() * Math.PI * 2, dir = rand() < .5 ? -1 : 1, pts = spiral(cx, cy, R, a0, dir);
        if (!pts.every(([x, y]) => x < HALF && both(x, y) && sp.ok(x, y, .8, 2.4))) continue;
        // leaves on the outer turn, on its outside, every eighth step
        const lv = [];
        for (let i = 3; i < pts.length * .4; i += 9) {
          const [bx, by] = pts[i];
          const ang = Math.atan2(by - cy, bx - cx) + dir * .5; // outward, swept a little along the curl
          const L = Math.min(15, Math.max(6.5, R * .58)), tx = bx + Math.cos(ang) * L, ty = by + Math.sin(ang) * L;
          const mx = bx + Math.cos(ang) * L * .5, my = by + Math.sin(ang) * L * .5;
          if (tx < HALF && both(tx, ty) && both(mx, my) && sp.ok(mx, my, L * .34, .8)) lv.push([bx, by, ang, L, i / pts.length]);
        }
        placed++;
        for (const [x, y] of pts) sp.add(x, y, .8);
        const delay = placed * .06;
        for (const side of [1, -1]) {
          const P = side === 1 ? pts : pts.map(([x, y]) => [mir(x), y]);
          const d = 'M' + P.map((p) => f(p[0]) + ' ' + f(p[1])).join('L');
          if (st.hatch) el('path', { d, stroke: PAPER, 'stroke-width': 3.4 }, scrolls);
          anim.push({ node: el('path', { d, stroke: st.hatch ? INK : st.orn, 'stroke-width': st.stipple ? 1.1 : 1.5 }, scrolls), vine: true, t: delay });
        }
        const [ex, ey] = pts[pts.length - 1];
        twin((side) => el('circle', { cx: f(side === 1 ? ex : mir(ex)), cy: f(ey), r: f(Math.max(1, R * .07)), fill: st.orn }, leaves), ex, ey, delay + .9);
        for (const [bx, by, ang, L, at] of lv) {
          sp.add(bx + Math.cos(ang) * L * .5, by + Math.sin(ang) * L * .5, L * .34);
          twin((side) => {
            const g2 = el('g', {}, leaves), x = side === 1 ? bx : mir(bx), a = side === 1 ? ang : Math.PI - ang;
            el('path', { d: leafPath(x, by, a, L), fill: st.orn, stroke: st.outline || 'none', 'stroke-width': .7 }, g2);
            el('path', { d: `M${f(x + Math.cos(a) * L * .15)} ${f(by + Math.sin(a) * L * .15)}L${f(x + Math.cos(a) * L * .78)} ${f(by + Math.sin(a) * L * .78)}`, stroke: st.rib, 'stroke-width': .6, fill: 'none' }, g2);
            return g2;
          }, bx, by, delay + at * .9);
        }
      }
    }

    // stars, rosettes and seeds in the gaps: fewer, larger apart, and mirrored like the scrolls
    if (!st.stipple) {
      const small = el('g', {}, orn);
      let count = 0;
      for (let i = 0; i < 900 && count < 22; i++) {
        const x = M + rand() * (HALF - M), y = M + rand() * (S - 2 * M);
        const kind = rand(), r = kind < .3 ? 3.2 + rand() * 1.4 : 1.1 + rand() * .7;
        if (!both(x, y) || !both(x + r, y) || !both(x - r, y) || x + r > HALF || !sp.ok(x, y, r, 4.2)) continue;
        sp.add(x, y, r); count++;
        twin((side) => {
          const cx = side === 1 ? x : mir(x);
          if (kind < .3 && st.rosettes) {
            const node = el('g', { fill: PAPER, stroke: INK, 'stroke-width': .6 }, small);
            for (let p = 0; p < 6; p++) { const a = p * Math.PI / 3; el('circle', { cx: f(cx + Math.cos(a) * r * .55), cy: f(y + Math.sin(a) * r * .55), r: f(r * .42) }, node); }
            el('circle', { cx: f(cx), cy: f(y), r: f(r * .3), fill: INK }, node);
            return node;
          }
          if (kind < .3 && st.stars) return el('path', { d: star(cx, y, r), fill: st.orn }, small);
          return el('circle', { cx: f(cx), cy: f(y), r: f(r), fill: st.orn, stroke: st.outline || 'none', 'stroke-width': .6 }, small);
        }, x, y, .5 + rand() * .5);
      }
    }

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

  function play(anim, base) {
    for (const a of anim) {
      if (a.vine) {
        const len = a.node.getTotalLength();
        a.node.style.strokeDasharray = len; a.node.style.strokeDashoffset = len;
        a.node.animate([{ strokeDashoffset: len }, { strokeDashoffset: 0 }], { duration: 1500, delay: base + a.t * 1000, easing: 'cubic-bezier(.22,1,.36,1)', fill: 'forwards' });
      } else {
        a.node.style.opacity = '';
        a.node.style.transformBox = 'view-box';
        a.node.style.transformOrigin = `${a.ox}px ${a.oy}px`;
        a.node.animate([{ transform: 'scale(0)', opacity: 0 }, { transform: 'scale(1)', opacity: 1 }], { duration: 520, delay: base + 250 + a.t * 1300, easing: 'cubic-bezier(.22,1,.36,1)', fill: 'backwards' });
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
      if ('now' in span.dataset) play(anim, 200);
      else { span._anim = anim; anim.forEach(a => { if (a.vine) { const l = a.node.getTotalLength(); a.node.style.strokeDasharray = l; a.node.style.strokeDashoffset = l; } else a.node.style.opacity = 0; }); io.observe(span); }
    });
  });

})();
