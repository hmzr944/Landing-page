/* Arbor · site v3 : interactions partagées par toutes les pages (voir site-v3.css).
   Chaque geste répond à l'utilisateur (pointeur, glisser, clic, clavier) : aucune boucle, aucune animation qui
   tourne seule. Transform et opacité seulement. Mouvement réduit : les objets se posent sans élan.
   Rien n'est simulé : prix et calculs viennent des tarifs publiés, raccourcis et espaces de js/desktop.js et js/spaces.js. */
(function () {
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const raf = (fn) => { let q = false, arg; return (x) => { arg = x; if (!q) { q = true; requestAnimationFrame(() => { q = false; fn(arg); }); } }; };

  /* 1. La lumière du bandeau suit le pointeur (souris) */
  if (fine && !reduce) $$('[data-beam]').forEach((el) => {
    const set = raf((e) => { const r = el.getBoundingClientRect(); el.style.setProperty('--mx', `${(e.clientX - r.left) / r.width * 100}%`); el.style.setProperty('--my', `${(e.clientY - r.top) / r.height * 100}%`); });
    el.addEventListener('pointermove', set);
  });
  /* 2. Boutons aimantés : ils se penchent vers le pointeur, reviennent en place au départ */
  if (fine && !reduce) $$('[data-magnet]').forEach((b) => {
    b.addEventListener('pointermove', (e) => { const r = b.getBoundingClientRect(); b.style.transform = `translate(${((e.clientX - r.left) / r.width - 0.5) * 10}px, ${((e.clientY - r.top) / r.height - 0.5) * 8}px)`; });
    b.addEventListener('pointerleave', () => { b.style.transform = ''; });
  });
  /* 3. Verre éclairé : la lumière se pose sous le pointeur */
  if (fine) $$('.v3s-spot').forEach((c) => {
    c.addEventListener('pointermove', (e) => { const r = c.getBoundingClientRect(); c.style.setProperty('--px', `${e.clientX - r.left}px`); c.style.setProperty('--py', `${e.clientY - r.top}px`); c.classList.add('lit'); });
    c.addEventListener('pointerleave', () => c.classList.remove('lit'));
  });

  /* Bascule à pastille : place la pastille sous le bouton choisi */
  const placeThumb = (sw) => { const on = $('button[aria-pressed="true"]', sw), t = $('.v3s-thumb', sw); if (on && t) { t.style.width = `${on.offsetWidth}px`; t.style.transform = `translateX(${on.offsetLeft}px)`; } };
  const switches = $$('.v3s-switch');
  switches.forEach(placeThumb);
  addEventListener('resize', () => switches.forEach(placeThumb));
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => switches.forEach(placeThumb));

  /* ---------- Tarifs : mois ou année ---------- */
  $$('[data-period]').forEach((b) => b.addEventListener('click', () => {
    const p = b.dataset.period, sw = b.closest('.v3s-switch');
    $$('button', sw).forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    placeThumb(sw);
    $$('a[data-href-m]').forEach((a) => { a.href = a.dataset[p === 'y' ? 'hrefY' : 'hrefM']; }); // l'abonnement suit la formule affichée
    $$('.price-tag[data-m]').forEach((t) => { const html = t.dataset[p]; if (t.innerHTML === html) return; t.innerHTML = html; t.classList.remove('roll'); void t.offsetWidth; t.classList.add('roll'); });
  }));
  /* Calculateur Business Équipe : 7 € HT par utilisateur actif et par mois (tarif publié), Entreprise au-delà de 200 */
  const n = $('#calcN'), out = $('#calcOut'), crowd = $('#calcCrowd');
  if (n && out && crowd) {
    const MAX = +n.max, eur = (v) => `${v.toLocaleString('fr-FR')} €`;
    crowd.innerHTML = Array.from({ length: 200 }, (_, j) => `<i style="--j:${j % 40}"></i>`).join('');
    const dots = $$('i', crowd);
    const paint = () => {
      const v = +n.value, over = v > 200;
      n.style.setProperty('--fill-p', `${(v - n.min) / (MAX - n.min) * 100}%`);
      dots.forEach((d, j) => d.classList.toggle('on', j < Math.min(v, 200)));
      crowd.classList.toggle('over', over); out.classList.toggle('quote', over);
      out.innerHTML = over
        ? `<b>${v} personnes</b><span><b>Sur devis</b>Au-delà de 200 personnes : Business Entreprise, avec SSO et hébergement dans l’Union européenne.</span>`
        : `<b>${v} personnes</b><span><b class="num">${eur(v * 7)}</b> HT par mois, soit ${eur(v * 84)} HT par an</span>`;
      n.setAttribute('aria-valuetext', over ? `${v} personnes, sur devis` : `${v} personnes, ${v * 7} euros hors taxes par mois`);
    };
    n.addEventListener('input', paint); paint();
  }

  /* Objet à faire pivoter (fenêtre de Télécharger, téléphone de Mobile) : glisser avec élan, flèches, survol léger */
  const spinner = (box, { inner, ry0, rx0, maxX, full }) => {
    if (!box) return;
    let ry = ry0, rx = rx0, vel = 0, drag = null, coast = 0;
    const set = () => { inner.style.setProperty('--ry', `${ry}deg`); if (rx0 !== null) inner.style.setProperty('--rx', `${rx}deg`); };
    const lim = (v) => (full ? v : clamp(v, -32, 32));
    const glide = () => { if (Math.abs(vel) < 0.05) { box.classList.remove('live'); coast = 0; if (!full) { ry = ry0; rx = rx0; set(); } return; } ry = lim(ry + vel); vel *= 0.93; set(); coast = requestAnimationFrame(glide); };
    box.addEventListener('pointerdown', (e) => { if (e.button) return; cancelAnimationFrame(coast); drag = { x: e.clientX, y: e.clientY, ry, rx, t: e.timeStamp, lx: e.clientX }; box.setPointerCapture(e.pointerId); box.classList.add('drag', 'used'); });
    box.addEventListener('pointermove', (e) => {
      if (drag) { const dx = e.clientX - drag.x, dy = e.clientY - drag.y; ry = lim(drag.ry + dx * 0.4); if (rx0 !== null) rx = clamp(drag.rx - dy * 0.15, -maxX, maxX); const dt = Math.max(1, e.timeStamp - drag.t); vel = (e.clientX - drag.lx) / dt * 6; drag.t = e.timeStamp; drag.lx = e.clientX; set(); return; }
      if (fine && !reduce && e.pointerType === 'mouse' && !full) { const r = box.getBoundingClientRect(); box.classList.add('live'); ry = ry0 + ((e.clientX - r.left) / r.width - 0.5) * 16; rx = rx0 - ((e.clientY - r.top) / r.height - 0.5) * 10; set(); }
    });
    const end = () => { if (!drag) return; drag = null; box.classList.remove('drag'); if (reduce) { vel = 0; if (!full) { ry = ry0; rx = rx0; } set(); return; } box.classList.add('live'); coast = requestAnimationFrame(glide); };
    box.addEventListener('pointerup', end); box.addEventListener('pointercancel', end);
    box.addEventListener('pointerleave', () => { if (!drag && !full && !coast) { box.classList.remove('live'); ry = ry0; rx = rx0; set(); } });
    box.addEventListener('keydown', (e) => { if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return; e.preventDefault(); box.classList.add('used'); box.classList.remove('live'); ry = lim(ry + (e.key === 'ArrowRight' ? 30 : -30)); set(); });
    set();
  };
  const win = $('.v3s-win'); if (win) spinner(win, { inner: $('.v3s-win-in', win), ry0: -14, rx0: 8, maxX: 18, full: false });
  const spin = $('.v3s-spin'); if (spin) spinner(spin, { inner: $('.v3s-spin-in', spin), ry0: -16, rx0: null, maxX: 0, full: true });

  /* ---------- Télécharger : clavier d'essai ---------- */
  const kb = $('#kb');
  if (kb) {
    const scr = $('.v3s-screen', kb), mod = $('.v3s-mod', kb), keys = $$('button[data-t]', kb);
    const mac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent || '');
    const show = (b) => {
      keys.forEach((k) => k.setAttribute('aria-pressed', String(k === b)));
      scr.innerHTML = `<i class="ph ph-${b.dataset.i}" aria-hidden="true"></i><div><b>${b.dataset.t}</b><span>${b.dataset.d}</span></div><kbd class="v3s-combo">${mac ? '⌘' : 'Ctrl'} ${b.dataset.k.toUpperCase()}</kbd>`;
      scr.classList.remove('swap'); void scr.offsetWidth; scr.classList.add('swap');
      [mod, b].forEach((k) => { k.classList.add('down'); setTimeout(() => k.classList.remove('down'), 160); });
    };
    keys.forEach((b) => b.addEventListener('click', () => show(b)));
    kb.addEventListener('keydown', (e) => { if (e.ctrlKey || e.metaKey || e.altKey) return; const b = keys.find((k) => k.dataset.k === e.key.toLowerCase()); if (b) { e.preventDefault(); show(b); } });
    keys[0].setAttribute('aria-pressed', 'true');
  }

  /* ---------- Mobile : écrans en arc ---------- */
  const arc = $('#arc');
  if (arc) {
    const slides = $$('.v3s-slide', arc), dots = $$('.v3s-dots i'), N = slides.length;
    let cur = 0, drag = null;
    const lay = (off = 0) => slides.forEach((s, i) => { const o = i - cur + off; s.style.setProperty('--o', o.toFixed(3)); s.style.setProperty('--a', Math.min(3, Math.abs(o)).toFixed(3)); s.classList.toggle('on', i === cur); s.setAttribute('aria-hidden', String(i !== cur)); });
    const go = (i) => { cur = clamp(i, 0, N - 1); lay(); dots.forEach((d, k) => d.classList.toggle('on', k === cur)); };
    $$('.v3s-arc-b').forEach((b) => b.addEventListener('click', () => go(cur + +b.dataset.d)));
    arc.addEventListener('keydown', (e) => { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); go(cur + (e.key === 'ArrowRight' ? 1 : -1)); } });
    arc.addEventListener('pointerdown', (e) => { if (e.button) return; drag = { x: e.clientX, moved: false, w: slides[0].offsetWidth * 0.72 }; arc.setPointerCapture(e.pointerId); });
    arc.addEventListener('pointermove', (e) => { if (!drag) return; const dx = e.clientX - drag.x; if (Math.abs(dx) > 6) { drag.moved = true; arc.classList.add('drag'); } if (drag.moved) lay(clamp(dx / drag.w, -1.2, 1.2)); });
    const end = (e) => {
      if (!drag) return; const d = drag; drag = null; arc.classList.remove('drag');
      if (d.moved) { const dx = e.clientX - d.x; go(cur - Math.round(clamp(dx / d.w, -2, 2))); return; }
      const hit = slides.find((s) => { const r = s.getBoundingClientRect(); return e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom && s.classList.contains('on'); }) ||
        slides.slice().sort((a, b) => +b.style.zIndex - +a.style.zIndex).find((s) => { const r = s.getBoundingClientRect(); return e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom; });
      if (hit) go(slides.indexOf(hit));
    };
    arc.addEventListener('pointerup', end);
    arc.addEventListener('pointercancel', () => { drag = null; arc.classList.remove('drag'); lay(); });
    go(Math.floor(N / 2));
  }
  /* Mobile : choix du téléphone (reconnu automatiquement, modifiable) */
  const osRoot = $('[data-os-root]');
  if (osRoot) {
    const tabs = $$('[data-os-tab]', osRoot), panes = $$('[data-os-pane]', osRoot), sw = $('.v3s-switch', osRoot);
    const pick = (k) => { tabs.forEach((t) => t.setAttribute('aria-pressed', String(t.dataset.osTab === k))); panes.forEach((p) => { p.hidden = p.dataset.osPane !== k; }); placeThumb(sw); };
    tabs.forEach((t) => t.addEventListener('click', () => pick(t.dataset.osTab)));
    osRoot.classList.add('ready');
    pick(/Android/.test(navigator.userAgent || '') ? 'android' : 'ios');
  }

  /* ---------- Documentation : recherche instantanée parmi les pages (titres et rubriques), touche « / » ---------- */
  const find = $('.v3s-find');
  if (find) {
    const input = $('input', find), list = $('ul', find);
    let idx = []; try { idx = JSON.parse(find.dataset.index || '[]'); } catch (e) { idx = []; }
    const norm = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
    let hits = [], sel = 0;
    const render = () => {
      const q = norm(input.value.trim());
      if (!q) { list.hidden = true; input.removeAttribute('aria-activedescendant'); return; }
      hits = idx.filter(([, , l, g]) => norm(`${l} ${g}`).includes(q)).slice(0, 8); sel = 0;
      list.innerHTML = hits.length ? hits.map(([x, ic, l, g], i) => `<li id="df-${i}" role="option" aria-selected="${i === sel}"><a href="${x}.html"><i class="ph-fill ph-${ic}" aria-hidden="true"></i><span>${l}<small>${g}</small></span></a></li>`).join('') : '<li class="none" role="option" aria-disabled="true">Aucune page ne porte ce nom. Essaie « réviser », « installer » ou « données ».</li>';
      list.hidden = false; if (hits.length) input.setAttribute('aria-activedescendant', 'df-0');
    };
    const mark = () => { $$('li[role="option"]', list).forEach((li, i) => li.setAttribute('aria-selected', String(i === sel))); input.setAttribute('aria-activedescendant', `df-${sel}`); };
    input.addEventListener('input', render);
    input.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { if (!hits.length) return; e.preventDefault(); sel = (sel + (e.key === 'ArrowDown' ? 1 : hits.length - 1)) % hits.length; mark(); }
      else if (e.key === 'Escape') { input.value = ''; render(); }
    });
    find.addEventListener('submit', (e) => { e.preventDefault(); if (hits[sel]) location.href = `${hits[sel][0]}.html`; });
    document.addEventListener('click', (e) => { if (!find.contains(e.target)) list.hidden = true; });
    addEventListener('keydown', (e) => { if (e.key === '/' && !/INPUT|TEXTAREA|SELECT/.test((e.target && e.target.tagName) || '')) { e.preventDefault(); input.focus(); } });
  }
})();
