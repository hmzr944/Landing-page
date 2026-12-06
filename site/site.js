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
      state.innerHTML = `<div class="callout wip"><i class="ph ph-hourglass-medium" aria-hidden="true"></i><p><b>Aucune version publique pour l’instant.</b> Les installateurs sont construits et essayés automatiquement, mais pas encore publiés. En attendant, Arbor Web offre tout l’apprentissage, sans rien installer.</p></div>`;
      dl.dataset.state = 'aucune';
    });
})();

/* Arbor 3 · animation de l'accueil avec GSAP (skills officiels gsap-core, gsap-scrolltrigger, gsap-performance).
   Chaque mouvement a une raison : l'ouverture se compose dans l'ordre de lecture (titre, promesse, actions, puis le
   produit) ; les pastilles se posent comme des notes ; les cartes apparaissent quand on y arrive. Seulement des
   transformations et l'opacité (autoAlpha), une seule fois, et rien du tout si le mouvement réduit est demandé.
   Sans GSAP (réseau coupé), la page reste entièrement visible : l'état caché n'est posé qu'une fois GSAP chargé. */
window.addEventListener('DOMContentLoaded', () => {
  const g = window.gsap, ST = window.ScrollTrigger;
  if (!g || !document.querySelector('.band')) return;
  if (ST) g.registerPlugin(ST);
  const mm = g.matchMedia();
  mm.add('(prefers-reduced-motion: no-preference)', () => {
    // Arbor 4 · motion design (skill web-motion-design : les 12 principes de Disney appliqués au Web).
    // Les titres sont découpés en mots, chacun dans un masque : ils montent l'un après l'autre (chevauchement).
    // Le texte reste le même pour les lecteurs d'écran (seules des balises span sont ajoutées).
    const decouper = (h) => { if (h.dataset.split) return; h.dataset.split = '1'; h.innerHTML = h.textContent.trim().split(/\s+/).map((m) => `<span class="w"><span>${m}</span></span>`).join(' '); };
    document.querySelectorAll('.band h1, .sec h2').forEach(decouper);
    const tl = g.timeline({ defaults: { ease: 'power3.out' } });
    tl.from('.band h1 .w > span', { yPercent: 115, rotation: 5, duration: 0.85, stagger: 0.07, ease: 'power4.out' })
      .from('.band .lead', { y: 18, autoAlpha: 0, duration: 0.7 }, '-=0.55')
      .from('.band .btns', { y: 14, autoAlpha: 0, duration: 0.6 }, '-=0.5')
      .from('.notes li', { scale: 0, autoAlpha: 0, duration: 0.55, ease: 'back.out(1.8)', stagger: { each: 0.06, from: 'random' } }, '-=0.5')
      .from('.band-shot .mac', { y: 70, autoAlpha: 0, duration: 1 }, '-=0.6')
      .from('.band-shot .phone', { y: 110, rotation: 4, autoAlpha: 0, duration: 1 }, '-=0.8');
    if (ST) {
      // profondeur : les notes et le téléphone glissent un peu moins vite que la page (scrub léger)
      g.to('.notes', { yPercent: -25, ease: 'none', scrollTrigger: { trigger: '.band', start: 'top top', end: 'bottom top', scrub: 1 } });
      g.to('.band-shot .phone', { y: -36, ease: 'none', scrollTrigger: { trigger: '.band-shot', start: 'top 70%', end: 'bottom top', scrub: 1 } });
      // révélation des cartes, par lots, une seule fois
      document.documentElement.classList.add('gsap-on');
      g.set('[data-reveal]', { autoAlpha: 0, y: 28 });
      ST.batch('[data-reveal]', { start: 'top 88%', once: true, onEnter: (els) => g.to(els, { autoAlpha: 1, y: 0, duration: 0.7, ease: 'power3.out', stagger: 0.08, overwrite: true }) });
    }
    // la canopée du bandeau dérive lentement (aller-retour, transform seulement)
    g.utils.toArray('.band-aurora i').forEach((el, i) => {
      g.to(el, { xPercent: [12, -10, 8][i], yPercent: [8, 12, -10][i], scale: [1.12, 0.92, 1.08][i], duration: 14 + i * 4, ease: 'sine.inOut', yoyo: true, repeat: -1 });
    });
    // le verre suit légèrement le pointeur (bento et cartes), via quickTo : une seule animation réutilisée
    if (window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
      g.utils.toArray('.bento3 .cell, .tint').forEach((el) => {
        const rx = g.quickTo(el, 'rotationX', { duration: 0.5, ease: 'power3' }), ry = g.quickTo(el, 'rotationY', { duration: 0.5, ease: 'power3' });
        g.set(el, { transformPerspective: 900 });
        el.addEventListener('pointermove', (e) => { const r = el.getBoundingClientRect(); ry(((e.clientX - r.left) / r.width - 0.5) * 6); rx(-((e.clientY - r.top) / r.height - 0.5) * 6); });
        el.addEventListener('pointerleave', () => { rx(0); ry(0); });
      });
    }
    if (ST) {
      // barre de progression de lecture, en haut (échelle horizontale liée au défilement)
      const bar = document.createElement('div'); bar.className = 's-progress'; bar.setAttribute('aria-hidden', 'true'); document.body.appendChild(bar);
      g.fromTo(bar, { scaleX: 0 }, { scaleX: 1, ease: 'none', scrollTrigger: { start: 0, end: 'max', scrub: 0.3 } });
      // titres de section : les mots montent quand le titre entre dans l'écran (mise en scène : le titre, puis le texte)
      g.utils.toArray('.sec h2').forEach((h) => {
        const p = h.parentElement && h.parentElement.querySelector('p');
        const t = g.timeline({ scrollTrigger: { trigger: h, start: 'top 85%', once: true } });
        t.from(h.querySelectorAll('.w > span'), { yPercent: 115, rotation: 4, duration: 0.75, stagger: 0.05, ease: 'power4.out' });
        if (p) t.from(p, { y: 16, autoAlpha: 0, duration: 0.6, ease: 'power3.out' }, '-=0.45');
      });
      // le produit se redresse en perspective pendant qu'on descend (dessin solide : origine et perspective constantes)
      g.fromTo('.band-shot .mac', { rotationX: 16, transformPerspective: 1400, transformOrigin: '50% 100%', scale: 0.94 }, { rotationX: 0, scale: 1, ease: 'none', scrollTrigger: { trigger: '.band-shot', start: 'top 95%', end: 'top 35%', scrub: 0.8 } });
      // les faits arrivent en arc (x et y avec des courbes différentes), l'icône dépasse puis se pose
      ST.batch('.facts-row p', { start: 'top 92%', once: true, onEnter: (els) => {
        g.from(els, { x: -24, duration: 0.7, ease: 'power2.out', stagger: 0.08 });
        g.from(els, { y: 22, autoAlpha: 0, duration: 0.7, ease: 'back.out(1.7)', stagger: 0.08 });
        g.from(els.map((e) => e.querySelector('i')), { scale: 0, rotation: -40, duration: 0.6, ease: 'back.out(2.4)', stagger: 0.08, delay: 0.15 });
      } });
      // sections sombres : la lumière glisse plus lentement que la page (profondeur)
      g.utils.toArray('.sec.forest').forEach((sec) => {
        g.fromTo(sec, { '--glow-y': '0%' }, { '--glow-y': '40%', ease: 'none', scrollTrigger: { trigger: sec, start: 'top bottom', end: 'bottom top', scrub: true } });
      });
      // appel final : le bouton respire (action secondaire), une fois visible
      const fin = document.querySelector('.final .btn.primary, .final .btn');
      if (fin) g.to(fin, { scale: 1.04, boxShadow: '0 18px 40px -14px rgb(31 107 69 / .55)', duration: 1.6, ease: 'sine.inOut', yoyo: true, repeat: -1, scrollTrigger: { trigger: fin, start: 'top 95%', toggleActions: 'play pause resume pause' } });
    }
    // boutons aimantés : ils suivent un peu le pointeur, puis reviennent avec un léger rebond
    if (window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
      g.utils.toArray('.btn.lg, .final .btn').forEach((b) => {
        const qx = g.quickTo(b, 'x', { duration: 0.4, ease: 'power3' }), qy = g.quickTo(b, 'y', { duration: 0.4, ease: 'power3' });
        b.addEventListener('pointermove', (e) => { const r = b.getBoundingClientRect(); qx((e.clientX - r.left - r.width / 2) * 0.22); qy((e.clientY - r.top - r.height / 2) * 0.3); });
        b.addEventListener('pointerleave', () => { g.to(b, { x: 0, y: 0, duration: 0.7, ease: 'elastic.out(1, 0.45)' }); });
      });
    }
    // rail des six moments : chaque écran glisse un peu moins vite que le rail (parallaxe horizontale)
    const rail = document.querySelector('.rail');
    if (rail) {
      const imgs = [...rail.querySelectorAll('.story-steps li img')].map((im) => ({ im, q: g.quickTo(im, 'xPercent', { duration: 0.5, ease: 'power2' }) }));
      const suivre = () => { const c = rail.getBoundingClientRect(); imgs.forEach(({ im, q }) => { const r = im.parentElement.getBoundingClientRect(); q(((r.left + r.width / 2) - (c.left + c.width / 2)) / c.width * -8); }); };
      rail.addEventListener('scroll', suivre, { passive: true }); suivre();
    }
    // les écrans des six étapes montent quand on y arrive
    if (ST) ST.batch('.rail .story-steps li', { start: 'top 90%', once: true, onEnter: (els) => g.from(els, { y: 40, opacity: 0, duration: 0.7, ease: 'power3.out', stagger: 0.07 }) });
    return () => { document.documentElement.classList.remove('gsap-on'); document.querySelectorAll('.s-progress').forEach((b) => b.remove()); };
  });
});
