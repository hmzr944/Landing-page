/* Arbor · site public : menu, récit (écran du téléphone selon l'étape lue), arbre dessiné au défilement,
   sélecteur segmenté, extrait vérifié, notifications, page Télécharger.
   La page Télécharger lit la DERNIÈRE VERSION PUBLIÉE sur GitHub (releases du dépôt). Tant qu'aucune n'est publiée,
   elle le dit et propose Arbor Web : aucun bouton ne mène à un fichier qui n'existe pas. */
(function () {
  document.documentElement.classList.add('js');
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const io = (els, fn, opt) => { if (!('IntersectionObserver' in window)) { els.forEach((e) => fn(e, true)); return; } const o = new IntersectionObserver((es) => es.forEach((e) => fn(e.target, e.isIntersecting, o)), opt); els.forEach((e) => o.observe(e)); };

  // Menu (téléphone)
  const top = $('.s-top'), menu = $('.s-menu');
  if (menu) menu.addEventListener('click', () => { const o = top.classList.toggle('open'); menu.setAttribute('aria-expanded', String(o)); });
  const sel = $('.docs-sel');
  if (sel) sel.addEventListener('change', () => { location.href = sel.value; });

  // Récit : l'étape au centre de l'écran choisit l'image du téléphone (fondu flou)
  const steps = $$('.story-steps li');
  if (steps.length) {
    const shots = $$('.story-phone .scr img');
    const show = (i) => { steps.forEach((s, k) => s.classList.toggle('on', k === i)); shots.forEach((im, k) => im.classList.toggle('on', k === i)); };
    show(0);
    io(steps, (el, on) => { if (on) show(steps.indexOf(el)); }, { rootMargin: '-45% 0px -45% 0px' });
  }

  // Arbre : les branches se dessinent avec le défilement, puis les notions s'allument
  const tree = $('.tree-art');
  if (tree) {
    const nodes = $$('.nd', tree);
    let best = 0; // une fois dessiné, l'arbre le reste (pas d'effacement en remontant)
    const paint = () => {
      const r = tree.getBoundingClientRect(), vh = innerHeight;
      const p = reduce ? 1 : (best = Math.max(best, Math.min(1, Math.max(0, (vh - r.top) / (vh * .55 + r.height * .5)))));
      tree.style.setProperty('--p', p.toFixed(3));
      nodes.forEach((n) => n.classList.toggle('lit', p >= +(n.dataset.at || 1)));
    };
    // Performance (docs/motion-design-system.md, § 7) : le défilement n'est écouté que lorsque l'arbre est près de
    // l'écran, une image au plus par trame, et plus du tout une fois l'arbre entièrement dessiné.
    let queued = false, near = !('IntersectionObserver' in window);
    const tick = () => { queued = false; paint(); if (best >= 1) stop(); };
    const onScroll = () => { if (near && !queued) { queued = true; requestAnimationFrame(tick); } };
    const stop = () => { removeEventListener('scroll', onScroll); removeEventListener('resize', onScroll); if (watch) watch.disconnect(); };
    const watch = near ? null : new IntersectionObserver((es) => { near = es.some((e) => e.isIntersecting); if (near) onScroll(); }, { rootMargin: '50% 0px' });
    if (watch) watch.observe(tree);
    paint(); if (best < 1 && !reduce) { addEventListener('scroll', onScroll, { passive: true }); addEventListener('resize', onScroll); }
  }

  // Sélecteur segmenté : pastille glissante (courbe tiroir iOS), image et texte en fondu flou
  $$('.seg').forEach((seg) => {
    const btns = $$('button', seg), pill = $('.pill', seg), root = seg.closest('[data-seg-root]');
    const go = (i, focus) => {
      const b = btns[i];
      pill.style.width = `${b.offsetWidth}px`; pill.style.transform = `translateX(${b.offsetLeft - 3}px)`;
      btns.forEach((x, k) => { x.setAttribute('aria-selected', String(k === i)); x.tabIndex = k === i ? 0 : -1; });
      $$('[data-pane]', root).forEach((p) => p.setAttribute('aria-hidden', String(p.dataset.pane !== b.dataset.key)));
      if (focus) b.focus();
    };
    btns.forEach((b, i) => {
      b.addEventListener('click', () => go(i));
      b.addEventListener('keydown', (e) => { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); go((i + (e.key === 'ArrowRight' ? 1 : btns.length - 1)) % btns.length, true); } });
    });
    go(0); addEventListener('resize', () => go(btns.findIndex((b) => b.getAttribute('aria-selected') === 'true')));
  });

  // Extrait vérifié (surlignage) et notifications : une fois, à l'entrée dans l'écran
  io($$('.passage'), (el, on, o) => { if (on) { el.classList.add('seen'); o && o.unobserve(el); } }, { threshold: .6 });
  const notifs = $$('.notifs');
  notifs.forEach((n) => n.classList.add('wait'));
  io(notifs, (el, on, o) => { if (on) { el.classList.remove('wait'); o && o.unobserve(el); } }, { threshold: .4 });

  // ---------- Télécharger ----------
  const dl = $('#dl');
  if (!dl) return;
  const ua = navigator.userAgent || '';
  const os = /iPhone|iPad|iPod/.test(ua) ? 'ios' : /Android/.test(ua) ? 'android' : /Mac/.test(ua) ? 'mac' : /Win/.test(ua) ? 'win' : '';
  const mine = $(`[data-os="${os}"]`, dl);
  if (mine) mine.classList.add('mine');
  if (os === 'ios' || os === 'android') { const m = $('#dlMobile'); if (m) m.hidden = false; }

  const repo = dl.dataset.repo;
  const state = $('#dlState');
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const mo = (n) => `${(n / 1048576).toFixed(1).replace('.', ',')} Mo`;
  const pick = (assets, re) => assets.find((a) => re.test(a.name));
  const set = (key, a, rel) => {
    const card = $(`[data-os="${key}"]`, dl);
    const btn = $('[data-get]', card), meta = $('.meta', card);
    if (!a) { meta.textContent = 'Pas encore disponible dans cette version.'; return; }
    btn.href = a.browser_download_url; btn.removeAttribute('aria-disabled'); btn.querySelector('span').textContent = `Télécharger (${mo(a.size)})`;
    meta.textContent = `${a.name}, version ${rel.tag_name}`;
    const alt = $('[data-alt]', card);
    if (alt && key === 'win') { const msi = pick(rel.assets, /\.msi$/i); if (msi) { alt.href = msi.browser_download_url; alt.hidden = false; } }
  };
  fetch(`https://api.github.com/repos/${repo}/releases/latest`, { headers: { Accept: 'application/vnd.github+json' } })
    .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
    .then((rel) => {
      const as = rel.assets || [];
      set('win', pick(as, /setup\.exe$/i) || pick(as, /\.exe$/i), rel);
      set('mac', pick(as, /\.dmg$/i), rel);
      const sums = pick(as, /SHA256SUMS/i);
      const date = rel.published_at ? new Date(rel.published_at).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }) : '';
      state.innerHTML = `<div class="callout"><i class="ph ph-seal-check" aria-hidden="true"></i><p>Version <b>${esc(rel.tag_name)}</b>${date ? `, publiée le ${esc(date)}` : ''}.${sums ? ` Empreintes SHA-256 : <a href="${esc(sums.browser_download_url)}">SHA256SUMS.txt</a>.` : ''} <a href="${esc(rel.html_url)}">Notes de version</a>.</p></div>`;
      dl.dataset.state = 'publiee';
    })
    .catch(() => {
      $$('[data-os="win"] .meta, [data-os="mac"] .meta', dl).forEach((m) => { m.textContent = 'Première version publique en préparation.'; });
      // aucun bouton mort : en attendant la version publique, le bouton ouvre Arbor Web (dit tel quel)
      $$('[data-get]', dl).forEach((b) => { b.href = '../index.html#/'; b.removeAttribute('aria-disabled'); const t = b.querySelector('span'); if (t) t.textContent = 'Ouvrir Arbor Web en attendant'; });
      state.innerHTML = `<div class="callout wip"><i class="ph ph-hourglass-medium" aria-hidden="true"></i><p><b>Aucune version publique pour l’instant.</b> Les installateurs sont construits et essayés automatiquement, mais pas encore publiés. En attendant, Arbor Web offre tout l’apprentissage, sans rien installer.</p></div>`;
      dl.dataset.state = 'aucune';
    });
})();

/* Arbor · site v2 : mouvement GSAP sur toutes les pages (skills gsap-core, gsap-scrolltrigger, gsap-performance).
   Pousser : titres de section mot par mot, puis les blocs montent par lots, une seule fois. Sève : la barre de
   lecture suit le défilement. Les cartes en verre s'inclinent à peine sous le pointeur. Aucune boucle décorative.
   Transform et opacité seulement. Mouvement réduit : rien ne bouge, tout est visible. Sans GSAP : tout est visible. */
window.addEventListener('DOMContentLoaded', () => {
  const g = window.gsap, ST = window.ScrollTrigger;
  if (!g) return;
  if (ST) g.registerPlugin(ST);
  const mm = g.matchMedia();
  mm.add('(prefers-reduced-motion: no-preference)', () => {
    const root = document.documentElement;
    // ouverture de la page : le bandeau compose dans l'ordre de lecture
    const head = document.querySelector('.hero, section.m-hero, .doc-band, .v3-hero');
    if (head) {
      const parts = head.querySelectorAll(':scope h1, :scope .db-t, :scope .lead, :scope .db-t + p, :scope .btns, :scope .note, :scope .stage, :scope .phone, :scope .v3-pill, :scope .h2-lead, :scope .v3-ask, :scope .v3-chips, :scope .v3-btns, :scope .v3-stage');
      g.from(parts, { y: 22, autoAlpha: 0, duration: 0.7, ease: 'power3.out', stagger: 0.07, clearProps: 'transform,opacity,visibility' });
    }
    if (ST) {
      // titres de section : les mots montent dans leur masque
      const decouper = (h) => { if (h.dataset.split || h.querySelector('*')) return; h.dataset.split = '1'; h.innerHTML = h.textContent.trim().split(/\s+/).map((m) => `<span class="w"><span>${m}</span></span>`).join(' '); };
      g.utils.toArray('.sec h2, .h2-know h2, .h2-temps h2, .h2-mesure h2, .v3-try h2, .v3-bento h2').forEach((h) => {
        decouper(h);
        const p = h.parentElement && h.parentElement.querySelector(':scope > p');
        const t = g.timeline({ scrollTrigger: { trigger: h, start: 'top 86%', once: true } });
        t.from(h.querySelectorAll('.w > span'), { yPercent: 110, duration: 0.7, stagger: 0.045, ease: 'power4.out' });
        if (p) t.from(p, { y: 14, autoAlpha: 0, duration: 0.55, ease: 'power3.out' }, '-=0.45');
      });
      // blocs : par lots, une fois
      const blocs = g.utils.toArray('[data-reveal], .sec .card, .tint, .price-grid > *, .dl .card, .docs-nav .grp, .doc > *:not(h1), .h2-calls li, .h2-stages li, .h2-mesure-in > div, .facts-row p, .shelf figure, .legend li, .v3-flips > *, .v3-deck');
      blocs.forEach((b) => b.setAttribute('data-push', ''));
      root.classList.add('push-ready');
      ST.batch('[data-push]', { start: 'top 92%', once: true, onEnter: (els) => g.to(els, { autoAlpha: 1, y: 0, duration: 0.6, ease: 'power3.out', stagger: 0.06, overwrite: true }) });
      // barre de lecture
      const bar = document.createElement('div'); bar.className = 's-progress'; bar.setAttribute('aria-hidden', 'true'); document.body.appendChild(bar);
      g.fromTo(bar, { scaleX: 0 }, { scaleX: 1, ease: 'none', scrollTrigger: { start: 0, end: 'max', scrub: 0.3 } });
      // sections sombres : la lumière glisse plus lentement que la page
      g.utils.toArray('.sec.forest').forEach((sec) => {
        g.fromTo(sec, { '--glow-y': '0%' }, { '--glow-y': '40%', ease: 'none', scrollTrigger: { trigger: sec, start: 'top bottom', end: 'bottom top', scrub: true } });
      });
      // le produit se redresse en perspective à l'approche
      g.utils.toArray('.stage .mac, .band-shot .mac').forEach((m) => g.fromTo(m, { rotationX: 12, transformPerspective: 1400, transformOrigin: '50% 100%', scale: 0.96 }, { rotationX: 0, scale: 1, ease: 'none', scrollTrigger: { trigger: m, start: 'top 98%', end: 'top 40%', scrub: 0.8 } }));
    }
    // verre sous le pointeur : légère inclinaison (souris seulement)
    if (matchMedia('(hover: hover) and (pointer: fine)').matches) {
      g.utils.toArray('.tint, a.card, .dl .card').forEach((el) => {
        const rx = g.quickTo(el, 'rotationX', { duration: 0.5, ease: 'power3' }), ry = g.quickTo(el, 'rotationY', { duration: 0.5, ease: 'power3' });
        g.set(el, { transformPerspective: 900 });
        el.addEventListener('pointermove', (e) => { const r = el.getBoundingClientRect(); ry(((e.clientX - r.left) / r.width - 0.5) * 4); rx(-((e.clientY - r.top) / r.height - 0.5) * 4); });
        el.addEventListener('pointerleave', () => { rx(0); ry(0); });
      });
    }
    return () => { root.classList.remove('push-ready'); document.querySelectorAll('.s-progress').forEach((b) => b.remove()); };
  });
});
