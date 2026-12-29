/* Arbor 4 · introduction du téléphone en trois pages (visuels de la maquette fournie ; les textes disent
   comment Arbor fonctionne : choisir, comprendre, réviser), avant l'écran de compte, une seule fois.
   Mouvement (skill web-motion-design, principes de Disney appliqués au Web, avec GSAP) :
   - mise en scène : le visuel arrive d'abord, puis le titre mot par mot, puis le texte (ordre de lecture) ;
   - anticipation : avant de partir, la page recule de quelques pixels dans l'autre sens ;
   - chevauchement : les mots finissent leur mouvement après le visuel ;
   - exagération mesurée : le visuel dépasse un peu sa taille puis se pose (back.out) ;
   - action secondaire : halo qui respire et visuel qui flotte pendant la lecture ;
   - écrasement : la pastille active s'étire, le bouton s'écrase légèrement à l'appui.
   Page 1 : les trois feuilles sont rendues en 3D (three.js, js/scene3d.js) ; l'image fournie sert de repli.
   On glisse du doigt ou on utilise les boutons et les flèches du clavier. Sans GSAP ou avec le mouvement réduit,
   les pages changent sans animation. */
(function () {
  const FLAG = 'arbor:intro';
  const PAGES = [
    { img: 'feuilles', d3: 'trio', t: 'Choisis ce que tu veux apprendre', p: 'Écris un sujet ou ajoute ton cours. Arbor le découpe en petites leçons.', alt: 'Trois feuilles translucides, vert et pêche' },
    { img: 'experience', t: 'Comprends, puis entraîne-toi', p: 'Une explication courte, un exemple, puis des questions pour vérifier.', alt: 'Une leçon en vidéo entourée d’un livre, d’un éclair et d’un cerveau' },
    { img: 'arbre', t: 'Révise au bon moment', p: 'Arbor te repose les questions avant que tu oublies, et ton arbre pousse avec ce que tu retiens.', alt: 'Un arbre qui grandit, avec une coche de réussite' },
  ];
  let el = null, i = 0, fin = null, s3d = null, flotte = null, occupe = false;
  const G = () => (window.gsap && !(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) ? window.gsap : null);
  const vu = () => { try { return !!localStorage.getItem(FLAG); } catch (e) { return true; } };
  const logo = () => { const s = document.querySelector('.topbar .logo'); return s ? s.outerHTML.replace(/\b(lg)([ATL])\b/g, 'il$2').replace('class="logo"', 'class="logo intro-logo"') : ''; };
  const mots = (t) => t.split(' ').map((m) => `<span class="w"><span>${m}</span></span>`).join(' ');

  function page(k) {
    const p = PAGES[k];
    return `<section class="intro-page" data-k="${k}" aria-roledescription="page" aria-label="${k + 1} sur 3">
      ${k === 0 ? `<div class="intro-brand">${logo()}<b translate="no">Arbor</b></div>` : ''}
      <div class="intro-vis${p.d3 ? ' has-3d' : ''}"><i class="intro-halo" aria-hidden="true"></i><img src="assets/intro/${p.img}.webp" alt="${p.alt}" width="700" height="640" decoding="async" draggable="false" /></div>
      <h1 id="introT${k}">${mots(p.t)}</h1>
      <p>${p.p}</p>
    </section>`;
  }
  function pied() {
    const dots = `<div class="intro-dots" aria-hidden="true">${PAGES.map((_, k) => `<i class="${k === i ? 'on' : ''}"></i>`).join('')}</div>`;
    // dernière page : les choix de compte directement ici (plus d'écran d'accueil intermédiaire après la présentation)
    if (i === 2) return `${dots}<div class="intro-ctas duo"><button type="button" class="btn ghost intro-back" data-i="prev">Retour</button><button type="button" class="btn intro-go" data-i="signup">Créer mon compte</button></div>
      <div class="intro-alt"><button type="button" class="intro-link" data-i="login">J’ai déjà un compte</button><button type="button" class="intro-link" data-i="guest">Essayer sans compte</button><button type="button" class="intro-link" data-i="join">J’ai une invitation</button></div>`;
    const btns = i === 0 ? '<button type="button" class="btn big intro-go" data-i="next">Commencer</button>'
      : '<button type="button" class="btn ghost intro-back" data-i="prev">Retour</button><button type="button" class="btn intro-go" data-i="next">Suivant</button>';
    return `${dots}<div class="intro-ctas${i ? ' duo' : ''}">${btns}</div>`;
  }

  function montrer(k, dir) {
    const g = G(), stage = el.querySelector('.intro-stage'), old = stage.querySelector('.intro-page');
    const neu = document.createElement('div'); neu.innerHTML = page(k); const pg = neu.firstElementChild;
    const poser = () => {
      if (old) old.remove();
      stage.appendChild(pg);
      el.setAttribute('aria-labelledby', `introT${k}`);
      el.querySelector('.intro-foot').innerHTML = pied();
      lier();
      if (s3d) { s3d.stop(); s3d = null; }
      if (PAGES[k].d3 && window.Scene3D) s3d = Scene3D.monter(pg.querySelector('.intro-vis'), PAGES[k].d3);
      entrer(pg, dir);
      const go = el.querySelector('.intro-go'); if (go && matchMedia('(hover: hover)').matches) go.focus({ preventScroll: true });
    };
    if (g && old) {
      occupe = true;
      const s = dir === 'prev' ? -1 : 1;
      // anticipation (petit recul) puis sortie
      g.timeline({ onComplete: () => { occupe = false; poser(); } })
        .to(old, { x: 8 * s, duration: 0.12, ease: 'power1.out' })
        .to(old, { x: -60 * s, opacity: 0, duration: 0.26, ease: 'power2.in' });
    } else poser();
  }

  function entrer(pg, dir) {
    const g = G(); if (flotte) { flotte.kill(); flotte = null; }
    const dots = el.querySelector('.intro-dots .on');
    if (!g) return;
    const s = dir === 'prev' ? -1 : 1, vis = pg.querySelector('.intro-vis'), img = vis.querySelector('img'), k = +pg.dataset.k;
    const tl = g.timeline({ defaults: { ease: 'power3.out' } });
    if (pg.querySelector('.intro-brand')) tl.from(pg.querySelector('.intro-brand'), { y: -14, opacity: 0, duration: 0.5 });
    // chaque visuel a son entrée : feuilles qui s'ouvrent, carte qui pivote en perspective, arbre qui pousse
    if (k === 0) tl.from(vis, { scale: 0.82, rotation: -8, opacity: 0, duration: 0.9, ease: 'back.out(1.6)' }, 0);
    if (k === 1) tl.from(vis, { rotationY: -28 * s, x: 40 * s, opacity: 0, transformPerspective: 800, duration: 0.8, ease: 'back.out(1.4)' }, 0);
    if (k === 2) tl.from(img, { scaleY: 0.6, scaleX: 0.9, transformOrigin: '50% 92%', opacity: 0, duration: 0.95, ease: 'elastic.out(1, 0.6)' }, 0);
    tl.from(pg.querySelector('.intro-halo'), { scale: 0.4, opacity: 0, duration: 1.1, ease: 'power2.out' }, 0.05)
      .from(pg.querySelectorAll('h1 .w > span'), { yPercent: 110, rotation: 4, duration: 0.6, stagger: 0.06 }, 0.25)
      .from(pg.querySelector('p'), { y: 14, opacity: 0, duration: 0.5 }, 0.5)
      .from(el.querySelector('.intro-ctas'), { y: 18, opacity: 0, duration: 0.45 }, 0.55);
    if (dots) tl.fromTo(dots, { width: 8 }, { width: 22, duration: 0.45, ease: 'back.out(2.2)' }, 0.1);
    // pendant la lecture : le visuel flotte et le halo respire (en arc : x et y ne suivent pas la même courbe)
    flotte = g.timeline({ repeat: -1, yoyo: true, delay: 1 })
      .to(img, { y: -8, duration: 2.4, ease: 'sine.inOut' }, 0)
      .to(img, { x: 4, rotation: k === 1 ? 1.5 : 0.8, duration: 2.4, ease: 'power1.inOut' }, 0)
      .to(pg.querySelector('.intro-halo'), { scale: 1.08, opacity: 0.85, duration: 2.4, ease: 'sine.inOut' }, 0);
  }

  // au-delà de la dernière page, rien : on en sort par un choix de compte
  function aller(k, dir) { if (occupe || k < 0 || k > 2) return; i = k; montrer(k, dir); }
  function lier() {
    el.querySelectorAll('[data-i]').forEach((b) => {
      const k = b.dataset.i;
      b.onclick = () => (k === 'next' ? aller(i + 1, 'next') : k === 'prev' ? aller(i - 1, 'prev') : finir(k));
      // écrasement à l'appui (aussi en CSS, :active)
    });
  }
  function finir(choix) {
    try { localStorage.setItem(FLAG, String(Date.now())); } catch (e) { /* rien */ }
    const g = G(), node = el, f = fin;
    if (s3d) { s3d.stop(); s3d = null; } if (flotte) { flotte.kill(); flotte = null; }
    el = null; document.documentElement.classList.remove('in-intro'); document.removeEventListener('keydown', clavier);
    const fini = () => { node.remove(); f && f(choix); };
    if (g) g.to(node, { opacity: 0, scale: 1.04, duration: 0.35, ease: 'power2.in', onComplete: fini }); else fini();
  }

  // flèches du clavier, tant que la présentation est ouverte (même si le focus est resté sur la page)
  function clavier(e) { if (!el) return; if (e.key === 'ArrowRight') aller(i + 1, 'next'); if (e.key === 'ArrowLeft') aller(i - 1, 'prev'); }
  // page : 0 au premier lancement ; 2 quand on revient de l'écran de compte par « Retour »
  function ouvrir(apres, page = 0) {
    fin = apres; i = page;
    if (el) el.remove();
    el = document.createElement('div');
    el.className = 'arbor-intro'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true');
    el.innerHTML = '<div class="intro-bg" aria-hidden="true"><i></i><i></i><i></i></div><div class="intro-stage" aria-live="polite"></div><footer class="intro-foot"></footer>';
    document.body.appendChild(el);
    document.documentElement.classList.add('in-intro');
    montrer(i, 'next');
    // glisser du doigt
    let x0 = null, y0 = null;
    el.addEventListener('pointerdown', (e) => { x0 = e.clientX; y0 = e.clientY; }, { passive: true });
    el.addEventListener('pointerup', (e) => { if (x0 == null) return; const dx = e.clientX - x0, dy = e.clientY - y0; x0 = null; if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.4) (dx < 0 ? aller(i + 1, 'next') : aller(i - 1, 'prev')); });
    document.addEventListener('keydown', clavier);
    const g = G(); if (g) g.from(el.querySelectorAll('.intro-bg i'), { scale: 0.6, opacity: 0, duration: 1.4, stagger: 0.15, ease: 'power2.out' });
  }

  window.Intro = { doitOuvrir: () => !vu(), ouvrir, actif: () => !!el, oublier: () => { try { localStorage.removeItem(FLAG); } catch (e) { /* rien */ } } };
})();
