// humanity.zip: turning a page, ported from the personal site's turn() (PersonalWebsite/index.html). There one document
// holds every page; here each page is its own document, so the turn runs as a cross-document view transition.
// Forward away from home, back to home (or back through history). Reduced motion keeps the browser's plain fade.
const FILE = /\.(txt|md)$|^\/(load|guidelines)$/;
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
function turn(t, dir, before) {
  const root = document.documentElement;
  root.dataset.turn = dir;
  const sheet = document.createElement('div');
  sheet.className = 'turn';
  sheet.setAttribute('aria-hidden', 'true');
  sheet.innerHTML = '<div class="leaf"></div><div class="cast"></div>';
  const add = () => { before?.(); (document.body || root).append(sheet); };
  t ??= document.startViewTransition(add);
  if (!before) add();
  t.ready.then(() => {
    const W = innerWidth + 'px', time = { duration: 640, easing: 'cubic-bezier(.45, .05, .2, 1)', fill: 'both' };
    const fold = dir === 'fwd' ? [{ '--x': W }, { '--x': '0px' }] : [{ '--x': '0px' }, { '--x': W }];
    root.animate(fold, { ...time, pseudoElement: dir === 'fwd' ? '::view-transition-old(root)' : '::view-transition-new(root)' });
    sheet.animate(fold, time);
    sheet.lastChild.animate([{ opacity: 0 }, { opacity: 1, offset: .2 }, { opacity: 1, offset: .75 }, { opacity: 0 }], time);
  });
  t.finished.finally(() => { sheet.remove(); if (!before) delete root.dataset.turn; });
  return t;
}
addEventListener('pagereveal', e => {
  if (!e.viewTransition || still()) return;
  const act = window.navigation?.activation;
  const back = location.pathname === '/' || (act?.navigationType === 'traverse' && act.from && act.entry.index < act.from.index);
  document.documentElement.classList.remove('hold'); // the arriving page lies beneath the turn, already set
  turn(e.viewTransition, back ? 'back' : 'fwd');
});
// The agent files (plain text and JSON) cannot take part in a transition, so the page turns onto a blank leaf first
// and the browser opens the file when the turn ends.
document.addEventListener('click', e => {
  const a = e.target.closest?.('a[href]');
  if (!a || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || a.target) return;
  const url = new URL(a.href);
  if (url.origin !== location.origin || !FILE.test(url.pathname) || still() || !document.startViewTransition) return;
  e.preventDefault();
  turn(null, 'fwd', () => { const blank = document.createElement('div'); blank.className = 'blank'; document.body.append(blank); })
    .finished.finally(() => location.assign(url));
});
addEventListener('pageswap', e => { const to = e.activation?.entry?.url; if (e.viewTransition && to && FILE.test(new URL(to).pathname)) e.viewTransition.skipTransition(); });
// Back from a file: the browser may restore this page as it was left, mid-turn on a blank leaf.
addEventListener('pageshow', e => { if (!e.persisted) return; document.querySelectorAll('.blank, .turn').forEach(n => n.remove()); delete document.documentElement.dataset.turn; });
