// humanity.zip: turning a page, ported from the personal site's turn() (PersonalWebsite/index.html). There one document
// holds every page; here each page is its own document, so the turn runs as a cross-document view transition.
// Forward away from home, back to home (or back through history). Reduced motion keeps the browser's plain fade.
addEventListener('pagereveal', e => {
  const t = e.viewTransition;
  if (!t || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const root = document.documentElement, act = window.navigation?.activation;
  const back = location.pathname === '/' || (act?.navigationType === 'traverse' && act.from && act.entry.index < act.from.index);
  const dir = back ? 'back' : 'fwd';
  root.dataset.turn = dir;
  root.classList.remove('hold'); // the arriving page lies beneath the turn, already set
  const sheet = document.createElement('div');
  sheet.className = 'turn';
  sheet.setAttribute('aria-hidden', 'true');
  sheet.innerHTML = '<div class="leaf"></div><div class="cast"></div>';
  (document.body || root).append(sheet);
  t.ready.then(() => {
    const W = innerWidth + 'px', time = { duration: 640, easing: 'cubic-bezier(.45, .05, .2, 1)', fill: 'both' };
    const fold = dir === 'fwd' ? [{ '--x': W }, { '--x': '0px' }] : [{ '--x': '0px' }, { '--x': W }];
    root.animate(fold, { ...time, pseudoElement: dir === 'fwd' ? '::view-transition-old(root)' : '::view-transition-new(root)' });
    sheet.animate(fold, time);
    sheet.lastChild.animate([{ opacity: 0 }, { opacity: 1, offset: .2 }, { opacity: 1, offset: .75 }, { opacity: 0 }], time);
  });
  t.finished.finally(() => { sheet.remove(); delete root.dataset.turn; });
});
