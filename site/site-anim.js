/* Arbor · site : le mouvement (GSAP 3.15.1, ScrollTrigger et SplitText, servis depuis site/vendor/).
   Chaque mouvement a une raison :
   - ouverture : la page se compose dans l'ordre de lecture, une seule fois ; l'invite est là tout de suite, jamais masquée ;
   - écran de l'accueil : il se redresse quand on descend vers lui ;
   - scène « #savoir » : le défilement fait pousser l'arbre, une étape à la fois ;
   - extrait : le surlignage avance sur les mots retrouvés dans la source ;
   - équipes : la proposition, la relecture puis la validation arrivent dans cet ordre ;
   - barre et boutons de verre : la pastille et le reflet suivent le pointeur.
   Transform et opacité seulement (plus l'échelle du surlignage). Aucune boucle. Mouvement réduit ou script absent :
   tout est visible et à sa place. */
(function () {
  const root = document.documentElement;
  const g = window.gsap, ST = window.ScrollTrigger, Split = window.SplitText;
  const montrer = () => root.classList.remove('entre');
  if (!g || !ST) { montrer(); return; }
  g.registerPlugin(ST); if (Split) g.registerPlugin(Split);
  const $ = (s, el = document) => el.querySelector(s), $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const mm = g.matchMedia();

  mm.add('(prefers-reduced-motion: no-preference)', () => {
    /* 1. Ouverture */
    const tete = $('[data-tete]');
    if (tete) {
      const titre = $('[data-titre]', tete), suite = $$('[data-in]', tete), objet = $('[data-ecran], [data-objet]', tete);
      montrer();
      const tl = g.timeline({ defaults: { ease: 'power3.out' } });
      if (titre && Split) {
        const sp = Split.create(titre, { type: 'words', mask: 'words', wordsClass: 'mot' }); // SplitText garde le titre entier pour les lecteurs d'écran
        tl.from(sp.words, { yPercent: 105, duration: 0.8, stagger: 0.07, ease: 'power4.out', onComplete: () => sp.revert() });
      }
      if (suite.length) tl.from(suite, { y: 18, autoAlpha: 0, duration: 0.6, stagger: 0.08, clearProps: 'transform,opacity,visibility' }, titre ? 0.15 : 0);
      if (objet) tl.from(objet, { y: 70, autoAlpha: 0, duration: 1, clearProps: 'opacity,visibility' }, 0.2);
    }
    montrer();

    /* 2. L'écran de l'accueil se redresse, le téléphone se détache */
    const ecran = $('[data-ecran]');
    if (ecran) {
      g.set(ecran, { perspective: 1400 });
      const tl = g.timeline({ scrollTrigger: { trigger: tete, start: 'top top', end: () => `+=${innerHeight * 0.7}`, scrub: 0.6 } });
      tl.fromTo($('.ecran-large', ecran), { rotationX: 16, scale: 0.94, transformOrigin: '50% 100%' }, { rotationX: 0, scale: 1, ease: 'none' }, 0)
        .fromTo($('.ecran-tel', ecran), { y: 60 }, { y: -30, ease: 'none' }, 0);
    }

    /* 3. La scène : quatre étapes, un arbre. La hauteur est donnée par la classe « vivante » ; l'accroche est en CSS (sticky). */
    const scene = $('#savoir');
    if (scene) {
      scene.classList.add('vivante');
      const pas = $$('.scene-pas li', scene); let cur = 0;
      const dire = (pousse, i) => { window.arbreScene = { pousse, etat: i === 3 ? 'f' : null }; dispatchEvent(new CustomEvent('arbre', { detail: window.arbreScene })); };
      dire(0.12, 0);
      g.set(pas.slice(1), { opacity: 0, y: 36 });
      const passer = (i) => {
        if (i === cur) return; const sens = i > cur ? 1 : -1;
        pas.forEach((p, k) => { p.classList.toggle('on', k === i); if (k !== i && k !== cur) g.set(p, { opacity: 0 }); });
        g.to(pas[cur], { opacity: 0, y: -36 * sens, duration: 0.3, ease: 'power2.in', overwrite: true });
        g.fromTo(pas[i], { opacity: 0, y: 36 * sens }, { opacity: 1, y: 0, duration: 0.5, delay: 0.16, ease: 'power3.out', overwrite: true });
        cur = i;
      };
      const etat = { p: 0 };
      g.to(etat, { p: 1, ease: 'none', onUpdate: () => { const p = etat.p, i = Math.min(3, Math.floor(p * 4)); passer(i); dire(Math.min(1, 0.12 + p * 1.25), i); },
        scrollTrigger: { trigger: scene, start: 'top top', end: 'bottom bottom', scrub: 0.4 } });
    }

    /* 4. Le surlignage de l'extrait */
    const mark = $('.passage mark');
    if (mark) g.fromTo(mark, { '--lu': 0 }, { '--lu': 1, ease: 'none', scrollTrigger: { trigger: mark, start: 'top 82%', end: 'top 48%', scrub: 0.4 } });

    /* 5. Le circuit de relecture, dans l'ordre */
    const notifs = $$('.notif');
    if (notifs.length) g.from(notifs, { y: 28, autoAlpha: 0, duration: 0.55, stagger: 0.32, ease: 'power3.out', scrollTrigger: { trigger: '.notifs', start: 'top 78%', once: true } });

    return () => { const s = $('#savoir'); if (s) s.classList.remove('vivante'); window.arbreScene = { pousse: 1 }; dispatchEvent(new CustomEvent('arbre', { detail: window.arbreScene })); };
  });

  /* 6. La barre : la pastille glisse sous le lien survolé ou au clavier, et revient sur la page ouverte */
  const nav = $('.s-nav'), pastille = $('.s-pastille');
  mm.add('(min-width: 961px)', () => {
    if (!nav || !pastille) return undefined;
    const calme = matchMedia('(prefers-reduced-motion: reduce)').matches, liens = $$('a', nav), ici = $('a[aria-current]', nav);
    const aller = (a, vite) => { if (!a) { g.to(pastille, { autoAlpha: 0, duration: 0.2 }); return; } g.to(pastille, { x: a.offsetLeft, width: a.offsetWidth, autoAlpha: 1, duration: vite || calme ? 0 : 0.45, ease: 'power3.out', overwrite: true }); };
    const poser = () => aller(ici, true); poser();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(poser);
    const entrer = (e) => aller(e.currentTarget), sortir = () => aller(ici);
    liens.forEach((a) => { a.addEventListener('pointerenter', entrer); a.addEventListener('focus', entrer); });
    nav.addEventListener('pointerleave', sortir); nav.addEventListener('focusout', sortir); addEventListener('resize', poser);
    return () => { liens.forEach((a) => { a.removeEventListener('pointerenter', entrer); a.removeEventListener('focus', entrer); }); nav.removeEventListener('pointerleave', sortir); nav.removeEventListener('focusout', sortir); removeEventListener('resize', poser); g.set(pastille, { clearProps: 'all' }); };
  });

  /* 7. Le verre : un reflet suit le pointeur dans chaque bouton (souris seulement) */
  if (matchMedia('(hover: hover) and (pointer: fine)').matches) $$('.btn').forEach((b) => b.addEventListener('pointermove', (e) => {
    const r = b.getBoundingClientRect(); b.style.setProperty('--px', `${e.clientX - r.left}px`); b.style.setProperty('--py', `${e.clientY - r.top}px`);
  }));
})();
