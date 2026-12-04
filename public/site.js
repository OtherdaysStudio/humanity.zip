// humanity.zip: shared by every page. Ported from the personal site (PersonalWebsite/index.html):
// the ink and marker filters, the pen underlines, the highlighter, their wear, the R wipe and the source on copy. No dark mode.
const root = document.documentElement;
document.body.insertAdjacentHTML('afterbegin', `<svg width="0" height="0" style="position:absolute" aria-hidden="true">
<filter id="ink" filterUnits="userSpaceOnUse" x="-8" y="-8" width="4000" height="24" color-interpolation-filters="sRGB"><!-- a region in px: Safari clips a % region to the near-flat stroke and hides it -->
  <feTurbulence type="fractalNoise" baseFrequency=".32" numOctaves="2" seed="4" result="grain"/>
  <feDisplacementMap in="SourceGraphic" in2="grain" scale="1.2" xChannelSelector="R" yChannelSelector="G" result="rough"/>
  <feGaussianBlur in="rough" stdDeviation=".28" result="soft"/>
  <feComponentTransfer in="soft"><feFuncA type="table" tableValues="0 .1 .85 1 1"/></feComponentTransfer>
</filter>
<filter id="marker" x="-3%" y="-40%" width="106%" height="180%" color-interpolation-filters="sRGB">
  <feTurbulence type="fractalNoise" baseFrequency=".04 .09" numOctaves="2" seed="9" result="wobble"/>
  <feDisplacementMap in="SourceGraphic" in2="wobble" scale="4" xChannelSelector="R" yChannelSelector="G" result="edge"/>
  <feTurbulence type="fractalNoise" baseFrequency=".004 .45" numOctaves="1" seed="2" result="streak"/>
  <feColorMatrix in="streak" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 .4 .7" result="grain"/>
  <feComposite in="edge" in2="grain" operator="in"/>
</filter></svg>`); // ink: roughens a line and lets it spread; marker: wobbles and streaks a highlighter stroke

// Wear: marks the reader leaves (inked underlines, highlights) are kept in this browser, per page, and come back on every visit.
const WEAR = 'wear:' + location.pathname.split('/').pop().replace(/^$/, 'index.html');
const wear = (() => { try { return JSON.parse(localStorage.getItem(WEAR)) || {}; } catch (e) { return {}; } })();
const keep = () => { try { localStorage.setItem(WEAR, JSON.stringify(wear)); } catch (e) {} };
const art = document.querySelector('article');
// Every text block on the page takes highlights (Lovish, 2026-12-04: "site wide except inside code blocks").
const BLOCK = 'p, li, h1, h2, .row .head > span:first-child, .row .end > span', CODE = '.cmd, code, pre';
const blocks = [...art.querySelectorAll(BLOCK)].filter(b => !b.closest(CODE));
const inked = new Set(wear.ink || []);

// Pen strokes for underlines: one hand-drawn line per phrase, never quite straight, ending with a small lift.
// The site draws one per link at its width; here the type scales with the window, so a resize draws a new one.
function penLines() {
  for (const a of document.querySelectorAll('.u')) {
    const w = a.offsetWidth;
    if (!w) continue;
    a.querySelector('.pen')?.remove();
    a.classList.toggle('inked', inked.has(a.textContent));
    const j = n => (Math.random() - .5) * n, f = n => n.toFixed(2);
    const d = `M${f(j(1.5))} ${f(3 + j(.8))}C${f(w * .3)} ${f(3 + j(1.4))} ${f(w * .7)} ${f(3 + j(1.4))} ${f(w + 1 + j(1.5))} ${f(2.6 + j(.8))}`;
    a.insertAdjacentHTML('beforeend', `<svg class="pen" viewBox="0 0 ${w} 6" preserveAspectRatio="none" aria-hidden="true"><path d="${d}" pathLength="1"/></svg>`);
  }
}
// Marks stay: the first hover inks a phrase's line for good, and it comes back on every visit.
document.addEventListener('pointerover', e => {
  const a = e.target.closest?.('.u');
  if (!a || a.classList.contains('inked')) return;
  inked.add(a.textContent);
  wear.ink = [...inked]; keep();
  requestAnimationFrame(() => a.classList.add('inked')); // after :hover has started the stroke, so it still draws
});

// Highlighter. Selecting text in a paragraph or list item lays a yellow mark under it, drawn live as you drag.
// A mark is stored as block, character offsets and the block's opening words; if the words change, it is dropped.
const sig = b => b.textContent.slice(0, 24).replace(/\s/g, ' ');
const hl = (wear.hl || []).filter(m => blocks[m.b] && sig(blocks[m.b]) === m.sig);
let committed = ''; // the selection already laid down, so pointerup and keyup never ink it twice
const keyOf = ms => ms.map(m => `${m.b}:${m.start}-${m.end}`).join();
function selMarks() {
  const sel = getSelection();
  if (!sel.rangeCount || sel.isCollapsed) return [];
  const R = sel.getRangeAt(0), out = [];
  blocks.forEach((b, i) => {
    if (!R.intersectsNode(b)) return;
    const at = (node, off) => { const r = document.createRange(); r.selectNodeContents(b); r.setEnd(node, off); return r.toString().length; };
    const start = b.contains(R.startContainer) ? at(R.startContainer, R.startOffset) : 0;
    const end = b.contains(R.endContainer) ? at(R.endContainer, R.endOffset) : b.textContent.length;
    if (end > start) out.push({ b: i, start, end, sig: sig(b) });
  });
  return out;
}
function rangeOf({ b, start, end }) {
  const r = document.createRange(), walk = document.createTreeWalker(blocks[b], NodeFilter.SHOW_TEXT);
  let pos = 0, started = false, n;
  while ((n = walk.nextNode())) {
    const len = n.data.length;
    if (!started && pos + len >= start) { r.setStart(n, start - pos); started = true; }
    if (started && pos + len >= end) { r.setEnd(n, end - pos); return r; }
    pos += len;
  }
  return null;
}
const jitter = n => { const x = Math.sin(n) * 1e4; return x - Math.floor(x) - .5; };
// Paths for one stroke: one wobbly band per line of text the range covers, with its own wobble (seeded, so stable).
// The site's band is 18 px tall on 18 px type; here it keeps that ratio to the type.
function strokeOf(m, base) {
  const range = rangeOf(m), rows = [], fs = parseFloat(getComputedStyle(art).fontSize), h = fs / 2;
  if (!range) return [];
  for (const r of range.getClientRects()) {
    if (r.width < 1 || r.height < fs / 2) continue;
    const mid = r.top + r.height / 2, row = rows.find(x => Math.abs(x.mid - mid) < fs / 2);
    if (row) { row.l = Math.min(row.l, r.left); row.r = Math.max(row.r, r.right); } else rows.push({ mid, l: r.left, r: r.right });
  }
  return rows.map((row, k) => {
    const j = t => jitter(m.b * 97 + m.start * 13 + k * 7 + (m.seed || 0) * 31 + t);
    const x0 = row.l - base.left - 2 + j(1) * 2, x1 = row.r - base.left + 2 + j(2) * 2, y = row.mid - base.top + 1 + j(3);
    return `M${x0 + 2} ${y - h + j(4)}L${x1} ${y - h + j(5) * 2}L${x1 - 2} ${y + h + j(6)}L${x0} ${y + h + j(7) * 2}Z`;
  });
}
// Highlighter over highlighter, as on print: every pass is its own stroke. On bare paper a stroke is plain yellow;
// where it crosses earlier strokes the inks multiply into a deeper yellow, each coat 30% weaker than the one under it.
function drawMarks() {
  document.querySelectorAll('svg.marks').forEach(m => m.remove());
  const sel = root.classList.contains('marking') ? selMarks() : []; // only a drag marks: Cmd+A and keyboard selections stay plain
  if (!sel.length) committed = ''; // a fresh selection of the same words is a fresh pass
  const passes = [...hl, ...(keyOf(sel) === committed ? [] : sel.map((m, i) => ({ ...m, seed: hl.length + i, live: true })))];
  if (!passes.length) return;
  art.insertAdjacentHTML('beforeend', '<svg class="marks" aria-hidden="true"><defs></defs><g></g></svg>');
  const svg = art.querySelector(':scope > svg.marks'), g = svg.lastChild, base = art.getBoundingClientRect();
  const drawn = [];
  passes.forEach((m, n) => {
    const d = strokeOf(m, base).join('');
    if (!d) return;
    // Wet to dry: a pass dries for 1.8s from the moment it was laid; a redraw picks the drying up at its real age.
    const age = m.at ? Date.now() - m.at : Infinity;
    const state = m.live ? 'fresh' : age < 1800 ? 'wet' : 'dry', delay = state === 'wet' ? `animation-delay:-${age}ms;` : '';
    g.insertAdjacentHTML('beforeend', `<path class="ink ${state}" d="${d}" style="${delay}"/>`);
    const under = drawn.filter(e => e.m.b === m.b && e.m.start < m.end && m.start < e.m.end);
    if (under.length) {
      svg.firstChild.insertAdjacentHTML('beforeend', `<clipPath id="under-${n}">${drawn.map(e => `<path d="${e.d}"/>`).join('')}</clipPath>`);
      g.insertAdjacentHTML('beforeend', `<path class="coat ${state}" d="${d}" clip-path="url(#under-${n})" style="--o:${(.7 ** under.length).toFixed(3)};${delay}"/>`);
    }
    drawn.push({ m, d });
  });
}
function commitMarks() {
  if (!root.classList.contains('marking')) return;
  const sel = selMarks();
  if (!sel.length || keyOf(sel) === committed) return;
  committed = keyOf(sel);
  const at = Date.now();
  hl.push(...sel.map((m, i) => ({ ...m, seed: hl.length + i, at })));
  wear.hl = hl; keep();
  drawMarks();
}
document.addEventListener('selectionchange', drawMarks);
// Rows are links, and a browser never starts a text selection inside a link. So a drag across a row's words is
// selected here, point to point, and the highlighter marks it as anywhere else; the click that ends the drag stays put.
const caretAt = (x, y) => { const c = document.caretPositionFromPoint?.(x, y); if (c) return [c.offsetNode, c.offset]; const r = document.caretRangeFromPoint?.(x, y); return r && [r.startContainer, r.startOffset]; };
let rowDrag = null;
document.addEventListener('mousedown', e => {
  const row = e.target.closest?.('.row');
  if (!row || e.button || !e.target.closest(BLOCK)) return;
  e.preventDefault(); // no link drag, no native selection
  rowDrag = { x: e.clientX, y: e.clientY, from: caretAt(e.clientX, e.clientY), moved: false };
});
document.addEventListener('mousemove', e => {
  if (!rowDrag || !rowDrag.from) return;
  if (!rowDrag.moved && Math.hypot(e.clientX - rowDrag.x, e.clientY - rowDrag.y) < 4) return;
  rowDrag.moved = true;
  const to = caretAt(e.clientX, e.clientY);
  if (to) getSelection().setBaseAndExtent(...rowDrag.from, ...to);
});
document.addEventListener('click', e => {
  if (rowDrag?.moved && e.target.closest?.('.row')) { e.preventDefault(); e.stopImmediatePropagation(); }
  rowDrag = null;
}, true);
// The pen: pressing on a paragraph or list item starts a mark, letting go lays it down.
document.addEventListener('pointerdown', e => {
  const blk = e.target.closest?.(BLOCK), pen = e.button === 0 && !!blk && art.contains(blk) && !blk.closest(CODE);
  root.classList.toggle('penned', pen); // the grey selection stays hidden for as long as this pen selection lasts
  if (pen) root.classList.add('marking');
});
// A keyboard selection (Cmd+A, Shift+arrows) is plain grey again; modifiers alone and copy leave the pen selection as it is.
addEventListener('keydown', e => { if (!['Meta', 'Control', 'Shift', 'Alt', 'c'].includes(e.key)) root.classList.remove('penned'); });
document.addEventListener('pointerup', () => { commitMarks(); root.classList.remove('marking'); drawMarks(); });
// R wipes every highlight and every inked underline on this page. Unlisted on purpose; ignored while typing or with a modifier held.
addEventListener('keydown', e => {
  if (e.key !== 'r' || e.metaKey || e.ctrlKey || e.altKey || e.target.closest?.('input, textarea, [contenteditable]')) return;
  hl.length = 0; wear.hl = []; inked.clear(); wear.ink = []; keep(); committed = ''; drawMarks();
  document.querySelectorAll('.inked').forEach(a => a.classList.remove('inked'));
});
// Marks sit on measured text, so they follow it: once the fonts arrive, and whenever the page's layout changes size.
let marksFrame, resizing;
new ResizeObserver(() => { cancelAnimationFrame(marksFrame); marksFrame = requestAnimationFrame(drawMarks); }).observe(art);
// Only a change of width changes the type: a phone's address bar shows and hides on scroll and fires resize with a new height, which must not redraw (and replay) the pens.
let penW = innerWidth;
addEventListener('resize', () => { if (innerWidth === penW) return; penW = innerWidth; clearTimeout(resizing); resizing = setTimeout(penLines, 150); });

// From the personal site: copy puts only the command on the clipboard, and says so for a moment.
document.addEventListener('click', async e => {
  const b = e.target.closest('.cmd button');
  if (!b) return;
  const cmd = b.closest('.cmd').querySelector('code').textContent;
  try { await navigator.clipboard.writeText(cmd); b.textContent = 'copied'; } catch (err) { b.textContent = 'select it'; }
  setTimeout(() => { b.textContent = 'copy'; }, 1600);
});

// From the personal site: contents rows. The leaders ink over one strike per dot; a row once inked stays inked.
for (const row of document.querySelectorAll('.row')) {
  const dots = row.querySelector('.dots'), key = row.href + row.textContent;
  const count = () => dots.style.setProperty('--n', Math.max(1, Math.round(dots.clientWidth / 7)));
  row.addEventListener('pointerenter', () => {
    count();
    if (inked.has(key)) return;
    inked.add(key); wear.ink = [...inked]; keep();
    requestAnimationFrame(() => row.classList.add('inked'));
  });
  row.addEventListener('focus', count);
  if (inked.has(key)) { row.classList.add('inked'); requestAnimationFrame(count); }
}

// Copying a passage brings its source along. A word copies as it is.
document.addEventListener('copy', e => {
  const text = getSelection().toString();
  if (text.length < 60 || getSelection().anchorNode?.parentElement?.closest('.cmd')) return; // a command copies clean, as on the personal site
  e.clipboardData.setData('text/plain', `${text}\n\nFrom humanity.zip, ${location.href.split('#')[0]}`);
  e.preventDefault();
});

// Let go of the page once the fonts are in and the marks sit on the real text, or after 1.2s at most.
Promise.race([document.fonts?.ready, new Promise(r => setTimeout(r, 1200))]).then(() => {
  penLines();
  drawMarks();
  requestAnimationFrame(() => root.classList.remove('hold'));
});

// Margin notes write themselves in once, as each comes fully into view (the corpus page's change notes).
const notes = document.querySelectorAll('[data-note]');
const watchNotes = () => {
  if (root.classList.contains('hold')) return requestAnimationFrame(watchNotes); // the page is still hidden: a note in view would write unseen
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('written'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -15% 0px' });
  notes.forEach(n => io.observe(n));
};
if (notes.length) setTimeout(watchNotes, 300);
