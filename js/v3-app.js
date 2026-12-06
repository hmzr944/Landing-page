/* Arbor · v3 dans l'application : des réponses à la main, sans toucher aux données ni aux règles.
   - Le défi du jour : sa lumière suit le pointeur (souris).
   - Tuiles du tableau de bord : lumière posée sous le pointeur, inclinaison de 3° au plus (souris).
   - Action principale du défi : bouton aimanté (souris).
   - Boutons pleins : une onde de sève part du point touché (retour du clic, une fois, 520 ms).
   Délégation sur le document : rien à rebrancher quand le routeur redessine l'écran. Aucune boucle.
   Mouvement réduit : ni inclinaison, ni aimant, ni onde ; la lumière (opacité seule) reste. */
(function () {
  const reduce = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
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
    if (reduce() || inOrg()) return;
    const h = document.querySelector(HEAD), t = h && h.querySelector('h1');
    if (!t) return;
    const k = `${(location.hash || '#/').split('/').slice(0, 2).join('/')}|${t.textContent.trim()}`;
    if (seenTitle.has(k)) return; seenTitle.add(k);
    h.classList.add('v3-h-in'); setTimeout(() => h.classList.remove('v3-h-in'), 900);
  }).observe(app, { childList: true });
  // Onde de sève : retour immédiat au clic, sur les boutons pleins (pas sur les liens ni les champs)
  document.addEventListener('pointerdown', (e) => {
    if (reduce() || e.button) return;
    const b = e.target.closest && e.target.closest('#app .btn:not(.ghost):not(.link-btn), #app .btn.big');
    if (!b || b.disabled) return;
    const r = b.getBoundingClientRect();
    b.classList.add('v3-rip-host');
    const s = document.createElement('span'); s.className = 'v3-ripple'; s.setAttribute('aria-hidden', 'true');
    s.style.setProperty('--x', `${e.clientX - r.left}px`); s.style.setProperty('--y', `${e.clientY - r.top}px`); s.style.setProperty('--s', String(Math.ceil(Math.hypot(r.width, r.height) / 6)));
    b.appendChild(s); s.addEventListener('animationend', () => s.remove(), { once: true });
  }, { passive: true });
})();
