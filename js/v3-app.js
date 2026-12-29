/* Arbor · v3 dans l'application : des réponses à la main, sans toucher aux données ni aux règles.
   - Le défi du jour : sa lumière suit le pointeur (souris).
   - Tuiles du tableau de bord : lumière posée sous le pointeur, inclinaison de 3° au plus (souris).
   - Action principale du défi : bouton aimanté (souris).
   - Boutons pleins : une onde de sève part du point touché (retour du clic, une fois, 520 ms).
   Délégation sur le document : rien à rebrancher quand le routeur redessine l'écran. Aucune boucle.
   Mouvement réduit : ni inclinaison, ni aimant, ni onde ; la lumière (opacité seule) reste. */
(function () {
  const reduce = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const V2 = document.documentElement.classList.contains('v2'); // la V2 retire reflet, inclinaison, aimant et onde
  const fine = !V2 && matchMedia('(hover: hover) and (pointer: fine)').matches;
  const TILES = '#app :is(.b-goal, .b-streak, .b-week, .b-card, .chart, .sp-tile, .door, .subject-card)';
  const HERO = '#app .today .b-hero';
  const MAGNET = '#app .today .b-hero .row-btns .btn.big:first-child';
  const inOrg = () => document.documentElement.classList.contains('in-org');
  let tile = null, hero = null, mag = null, q = false, last = null;

  const glow = (el) => { if (!el.querySelector(':scope > .v3-glow')) { const g = document.createElement('span'); g.className = 'v3-glow'; g.setAttribute('aria-hidden', 'true'); el.prepend(g); } el.classList.add('v3-lit'); };
  const leaveTile = () => { if (!tile) return; tile.classList.remove('lit', 'live'); tile.style.removeProperty('--rx'); tile.style.removeProperty('--ry'); tile = null; };
  const leaveMag = () => { if (mag) { mag.style.transform = ''; mag = null; } };
  const frame = () => {
    q = false; const e = last; if (!e) return;
    const t = e.target.closest ? e.target.closest(TILES) : null;
    if (t !== tile) { leaveTile(); if (t) { tile = t; glow(t); if (!reduce()) t.classList.add('v3-tilt'); } }
    if (tile) {
      const r = tile.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
      tile.style.setProperty('--px', `${e.clientX - r.left}px`); tile.style.setProperty('--py', `${e.clientY - r.top}px`); tile.classList.add('lit');
      if (!reduce()) { tile.classList.add('live'); tile.style.setProperty('--ry', `${((x - 0.5) * 5).toFixed(2)}deg`); tile.style.setProperty('--rx', `${(-(y - 0.5) * 5).toFixed(2)}deg`); }
    }
    const h = e.target.closest ? e.target.closest(HERO) : null;
    if (h) { hero = h; const r = h.getBoundingClientRect(); if (!reduce()) { h.style.setProperty('--mx', `${((e.clientX - r.left) / r.width * 100).toFixed(1)}%`); h.style.setProperty('--my', `${((e.clientY - r.top) / r.height * 100).toFixed(1)}%`); } }
    const m = e.target.closest ? e.target.closest(MAGNET) : null;
    if (m !== mag) leaveMag();
    if (m && !reduce()) { mag = m; m.setAttribute('data-v3-magnet', ''); const r = m.getBoundingClientRect(); m.style.transform = `translate(${((e.clientX - r.left) / r.width - 0.5) * 8}px, ${((e.clientY - r.top) / r.height - 0.5) * 6}px)`; }
  };
  if (fine) {
    document.addEventListener('pointermove', (e) => { if (e.pointerType !== 'mouse' || inOrg()) return; last = e; if (!q) { q = true; requestAnimationFrame(frame); } }, { passive: true });
    document.addEventListener('pointerleave', () => { leaveTile(); leaveMag(); });
  }
  // Entrée du titre de l'écran : à la première visite pendant la session seulement (un écran revu ne rejoue rien)
  const HEAD = '#app :is(.d2-head, .page-head, .study-head, .learn.learn-empty)';
  const seenTitle = new Set();
  const app = document.getElementById('app');
  if (app && 'MutationObserver' in window) new MutationObserver(() => {
    if (V2 || reduce() || inOrg()) return;
    const h = document.querySelector(HEAD), t = h && h.querySelector('h1');
    if (!t) return;
    const k = `${(location.hash || '#/').split('/').slice(0, 2).join('/')}|${t.textContent.trim()}`;
    if (seenTitle.has(k)) return; seenTitle.add(k);
    h.classList.add('v3-h-in'); setTimeout(() => h.classList.remove('v3-h-in'), 900);
  }).observe(app, { childList: true });
  /* Barre latérale (≥ 1200 px) : ‹ › réduit en rail d'icônes (gardé sur l'appareil), pastille active qui glisse,
     voile de survol qui suit le pointeur. La navigation reste faite de liens ordinaires. */
  const MINI = 'arbor:side-mini', root = document.documentElement;
  try { if (localStorage.getItem(MINI) === '1') root.classList.add('side-mini'); } catch (e) { /* stockage indisponible */ }
  const toggle = document.getElementById('sideToggle');
  const syncToggle = () => {
    if (!toggle) return; const mini = root.classList.contains('side-mini');
    toggle.setAttribute('aria-expanded', String(!mini));
    toggle.setAttribute('aria-label', mini ? 'Déplier la barre latérale' : 'Réduire la barre latérale');
    toggle.title = mini ? 'Déplier' : 'Réduire';
  };
  const parts = (nav) => {
    let ind = nav.querySelector(':scope > .sp-ind'), hov = nav.querySelector(':scope > .sp-hov');
    if (!ind) { ind = document.createElement('span'); ind.className = 'sp-ind'; ind.setAttribute('aria-hidden', 'true'); nav.prepend(ind); }
    if (!hov) { hov = document.createElement('span'); hov.className = 'sp-hov'; hov.setAttribute('aria-hidden', 'true'); nav.prepend(hov); }
    return { ind, hov };
  };
  const placeInd = (instant) => {
    const nav = document.querySelector('#spNav .sp-nav'); if (!nav) return;
    const { ind } = parts(nav), a = nav.querySelector('a[aria-current]');
    if (!a) { ind.classList.remove('on'); return; }
    if (instant || !ind.classList.contains('on')) { ind.style.transition = 'none'; }
    // Navigateur grand écran (styles-web.css) : onglets en ligne, la pastille glisse à l'horizontale
    if (getComputedStyle(nav).flexDirection === 'row') { ind.style.transform = `translateX(${a.offsetLeft}px)`; ind.style.width = `${a.offsetWidth}px`; ind.style.height = ''; }
    else { ind.style.transform = `translateY(${a.offsetTop}px)`; ind.style.height = `${a.offsetHeight}px`; ind.style.width = ''; }
    ind.classList.add('on');
    if (ind.style.transition) { void ind.offsetWidth; ind.style.transition = ''; }
  };
  if (toggle) {
    syncToggle();
    toggle.addEventListener('click', () => {
      const mini = root.classList.toggle('side-mini');
      try { localStorage.setItem(MINI, mini ? '1' : '0'); } catch (e) { /* rien */ }
      syncToggle(); placeInd(true);
    });
  }
  const spNav = document.getElementById('spNav');
  if (spNav && 'MutationObserver' in window) {
    new MutationObserver(() => placeInd(false)).observe(spNav, { childList: true, subtree: true, attributes: true, attributeFilter: ['aria-current'] });
    spNav.addEventListener('pointerover', (e) => {
      const a = e.target.closest && e.target.closest('.sp-nav a'); const nav = spNav.querySelector('.sp-nav'); if (!nav) return;
      const { hov } = parts(nav);
      if (!a || a.hasAttribute('aria-current')) { hov.classList.remove('on'); return; }
      const row = getComputedStyle(nav).flexDirection === 'row';
      const tf = row ? `translateX(${a.offsetLeft}px)` : `translateY(${a.offsetTop}px)`;
      if (!hov.classList.contains('on')) { hov.style.transition = 'none'; hov.style.transform = tf; void hov.offsetWidth; hov.style.transition = ''; }
      hov.style.transform = tf; if (row) { hov.style.width = `${a.offsetWidth}px`; hov.style.height = ''; } else { hov.style.height = `${a.offsetHeight}px`; hov.style.width = ''; } hov.classList.add('on');
    });
    spNav.addEventListener('pointerleave', () => { const h = spNav.querySelector('.sp-hov'); if (h) h.classList.remove('on'); });
    requestAnimationFrame(() => placeInd(true));
    addEventListener('resize', () => placeInd(true));
    // la largeur des onglets change quand la police arrive (ou que le repli s'applique) : on recale la pastille
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => placeInd(true)).catch(() => {});
    if (window.ResizeObserver) { const nv = document.querySelector('#spNav .sp-nav'); if (nv) new ResizeObserver(() => placeInd(true)).observe(nv); }
  }
  /* Téléphone : feuille « Tous tes espaces » (barre d'onglets, bouton Plus). Les huit espaces restent des liens
     ordinaires ; Échap, le fond, la croix ou un glissé vers le bas la ferment ; le focus revient au bouton. */
  const DESC = { home: 'Ton défi du jour', explorer: 'Un thème, une question', courses: 'Tes cours et documents', studio: 'Construire des parcours', pratiquer: 'Révisions et exercices', connaissance: 'Ton arbre de savoir', compagnon: 'Questions sur tes cours', progress: 'Mémoire et progrès' };
  const sheet = document.getElementById('mSheet'), more = document.getElementById('bnMore');
  if (sheet && more) {
    const panel = sheet.querySelector('.m-sheet-panel'), grid = document.getElementById('mGrid');
    const fill = () => {
      if (!window.Spaces || grid.childElementCount) return;
      const plus = V2 ? Spaces.NAV.filter(([k]) => !['home', 'courses', 'progress'].includes(k)) : Spaces.NAV; // V2 : ces trois-là sont déjà dans la barre
      grid.innerHTML = plus.map(([k, h, i, l]) => `<a href="${h}" data-sheet-close data-msp="${k}"><span class="m-ico"><i class="ph-fill ph-${i}" aria-hidden="true"></i></span><b>${V2 ? Spaces.NOMS[k] || l : l}</b><small>${DESC[k] || ''}</small></a>`).join('');
    };
    const mark = () => { const h = (location.hash || '#/').split('/').slice(0, 2).join('/'); grid.querySelectorAll('a').forEach((a) => { if (a.getAttribute('href') === (h === '#' ? '#/' : h)) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); }); };
    let opener = null;
    const open = () => {
      fill(); mark(); opener = document.activeElement; sheet.hidden = false; more.setAttribute('aria-expanded', 'true');
      document.documentElement.classList.add('m-sheet-open');
      requestAnimationFrame(() => { sheet.classList.add('on'); panel.focus({ preventScroll: true }); });
    };
    const close = () => {
      if (sheet.hidden) return;
      sheet.classList.remove('on'); more.setAttribute('aria-expanded', 'false'); document.documentElement.classList.remove('m-sheet-open');
      panel.style.transform = '';
      const done = () => { sheet.hidden = true; };
      if (reduce()) done(); else setTimeout(done, 260);
      if (opener && opener.focus) opener.focus({ preventScroll: true });
    };
    more.addEventListener('click', () => (sheet.hidden ? open() : close()));
    sheet.addEventListener('click', (e) => { if (e.target.closest('[data-sheet-close]')) close(); });
    document.getElementById('mSettings').addEventListener('click', () => { const b = document.getElementById('settingsBtn'); if (b) setTimeout(() => b.click(), 0); });
    document.addEventListener('keydown', (e) => {
      if (sheet.hidden) return;
      if (e.key === 'Escape') { e.preventDefault(); close(); return; }
      if (e.key === 'Tab') { // le focus reste dans la feuille
        const f = [...panel.querySelectorAll('a, button')]; if (!f.length) return;
        const first = f[0], last = f[f.length - 1];
        if (e.shiftKey && (document.activeElement === first || document.activeElement === panel)) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    });
    addEventListener('hashchange', close);
    // Glisser vers le bas pour fermer (depuis la poignée ou l'en-tête)
    let y0 = null, dy = 0, py = 0, pt = 0, v = 0; // la feuille suit le doigt ; un geste vif la ferme, même court ; vers le haut, elle résiste
    panel.addEventListener('pointerdown', (e) => { if (!e.target.closest('.m-grab, .m-sheet-h') || e.target.closest('button')) return; y0 = py = e.clientY; pt = e.timeStamp; dy = v = 0; panel.setPointerCapture(e.pointerId); panel.classList.add('drag'); });
    panel.addEventListener('pointermove', (e) => { if (y0 == null) return; dy = e.clientY - y0; if (dy < 0) dy = -((1 - 1 / ((-dy * 0.55) / 400 + 1)) * 400); const dt = e.timeStamp - pt; if (dt > 0) { v = (e.clientY - py) / dt; py = e.clientY; pt = e.timeStamp; } panel.style.transform = `translateY(${dy}px)`; });
    const end = () => { if (y0 == null) return; y0 = null; panel.classList.remove('drag'); if (dy > 24 && (dy > 120 || v > 0.5)) close(); else panel.style.transform = ''; };
    panel.addEventListener('pointerup', end); panel.addEventListener('pointercancel', end);
  }
  // Onde de sève : retour immédiat au clic, sur les boutons pleins (pas sur les liens ni les champs)
  document.addEventListener('pointerdown', (e) => {
    if (V2 || reduce() || e.button) return;
    const b = e.target.closest && e.target.closest('#app .btn:not(.ghost):not(.link-btn), #app .btn.big');
    if (!b || b.disabled) return;
    const r = b.getBoundingClientRect();
    b.classList.add('v3-rip-host');
    const s = document.createElement('span'); s.className = 'v3-ripple'; s.setAttribute('aria-hidden', 'true');
    s.style.setProperty('--x', `${e.clientX - r.left}px`); s.style.setProperty('--y', `${e.clientY - r.top}px`); s.style.setProperty('--s', String(Math.ceil(Math.hypot(r.width, r.height) / 6)));
    b.appendChild(s); s.addEventListener('animationend', () => s.remove(), { once: true });
  }, { passive: true });
})();
