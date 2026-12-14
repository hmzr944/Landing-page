/* =========================================================
   PULS : chorégraphie GSAP du site public (gsap 3.13, ScrollTrigger, SplitText).
   Règle : chaque animation a une raison, écrite au-dessus d'elle.
   Sécurité : les états de départ sont posés par GSAP lui-même. Si la bibliothèque
   ne se charge pas, ou si l'utilisateur demande moins de mouvement, rien n'est
   masqué et la page reste entièrement lisible.
   ========================================================= */
(() => {
  "use strict";
  const g = window.gsap, ST = window.ScrollTrigger, Split = window.SplitText;
  if (!g || !ST) return;
  g.registerPlugin(ST);
  if (Split) g.registerPlugin(Split);
  window.PULS_MOTION = { rows() {} };

  const mm = g.matchMedia();
  mm.add({ motion: "(prefers-reduced-motion: no-preference)", desktop: "(min-width: 1100px)" }, (ctx) => {
    const { motion, desktop } = ctx.conditions;
    if (!motion) return;
    const $$ = (s, el = document) => [...el.querySelectorAll(s)];

    // Hiérarchie : le titre se lit ligne par ligne, le message passe avant tout le reste.
    $$("[data-split]").forEach((el) => {
      el.classList.remove("reveal");
      const inHero = !!el.closest("[data-hero]") || !!el.closest(".page-head");
      if (!Split) return;
      Split.create(el, {
        type: "lines", mask: "lines", autoSplit: true,
        onSplit: (self) => g.from(self.lines, {
          yPercent: 108, duration: 1.05, ease: "expo.out", stagger: 0.09, delay: inHero ? 0.08 : 0,
          scrollTrigger: inHero ? undefined : { trigger: el, start: "top 86%", once: true },
        }),
      });
    });
    g.from("[data-hero-fade]", { y: 18, autoAlpha: 0, duration: 0.9, ease: "expo.out", stagger: 0.08, delay: 0.45 });

    // Narration : le produit se redresse et passe au premier plan à mesure que l'on descend vers lui.
    const frame = document.querySelector("[data-hero-frame]");
    if (frame) {
      g.fromTo(frame,
        { rotateX: desktop ? 14 : 6, scale: 0.94, y: 24, transformPerspective: 1800, transformOrigin: "50% 0%" },
        { rotateX: 0, scale: 1, y: 0, ease: "none", scrollTrigger: { trigger: frame, start: "top 92%", end: "top 22%", scrub: 0.6 } });
      g.from("[data-hero-note]", { x: -24, autoAlpha: 0, duration: 0.8, ease: "expo.out", scrollTrigger: { trigger: frame, start: "top 50%", once: true } });
    }
    // Le pouls de la marque se trace une fois, à l'arrivée : c'est le seul ornement du hero.
    $$(".hero-pulse path").forEach((p) => {
      const len = p.getTotalLength();
      g.fromTo(p, { strokeDasharray: len, strokeDashoffset: len }, { strokeDashoffset: 0, duration: 2.2, ease: "power2.inOut", delay: 0.3 });
    });

    // Narration : l'incident se déroule au rythme de la lecture ; chaque étape s'allume quand la ligne l'atteint.
    const inc = document.querySelector("[data-incident]");
    if (inc) {
      const items = $$("li", inc);
      items.forEach((li) => { li.classList.remove("reveal"); li.classList.add("in"); });
      const bar = inc.querySelector(".incident-progress");
      const vertical = window.matchMedia("(max-width: 767px)").matches;
      g.fromTo(bar, { [vertical ? "scaleY" : "scaleX"]: 0 }, {
        [vertical ? "scaleY" : "scaleX"]: 1, ease: "none",
        scrollTrigger: {
          trigger: inc, start: "top 72%", end: "bottom 42%", scrub: 0.5,
          onUpdate: (st) => items.forEach((li, i) => li.classList.toggle("lit", st.progress >= i / items.length + 0.02)),
        },
      });
    }

    // Hiérarchie : les moteurs entrent en cascade, dans l'ordre de lecture du bento.
    const engines = $$(".engine");
    engines.forEach((e) => { e.classList.remove("reveal"); });
    if (engines.length) {
      g.set(engines, { autoAlpha: 0, y: 40 });
      ST.batch(engines, { start: "top 90%", once: true, onEnter: (els) => g.to(els, { autoAlpha: 1, y: 0, duration: 0.9, ease: "expo.out", stagger: 0.1, overwrite: true }) });
    }

    // Narration : sur grand écran, la capture reste fixe pendant que les repères défilent un à un.
    const tour = document.querySelector("[data-tour]");
    if (tour && desktop && window.PULS_TOUR) {
      const steps = $$(".tour-steps [data-spot]", tour);
      const n = steps.length;
      $$(".reveal", tour).forEach((el) => { el.classList.remove("reveal"); el.classList.add("in"); });
      let current = -1;
      const st = ST.create({
        trigger: tour, start: "top 96px", end: () => `+=${Math.round(window.innerHeight * 0.55 * n)}`, pin: true, anticipatePin: 1,
        onUpdate: (self) => {
          const i = Math.min(n - 1, Math.floor(self.progress * n));
          if (i === current) return;
          current = i;
          window.PULS_TOUR.select(steps[i].dataset.spot);
          // Retour visuel : le repère actif apparaît, les autres s'effacent.
          const spot = tour.querySelector(`.hotspot[data-spot="${steps[i].dataset.spot}"]`);
          if (spot) g.fromTo(spot, { scale: 0.5 }, { scale: 1, duration: 0.5, ease: "back.out(2.4)" });
        },
      });
      // Un clic sur un repère amène le défilement à l'étape correspondante, au lieu de la contredire.
      tour.addEventListener("click", (e) => {
        const t = e.target.closest("[data-spot]");
        if (!t) return;
        const i = steps.findIndex((s) => s.dataset.spot === t.dataset.spot);
        if (i < 0) return;
        window.scrollTo({ top: st.start + ((i + 0.5) / n) * (st.end - st.start), behavior: "smooth" });
      });
    }

    // Narration : dans l'appel final, le pouls se trace au défilement et se termine avec la section.
    $$(".final svg path").forEach((p) => {
      const len = p.getTotalLength();
      g.fromTo(p, { strokeDasharray: len, strokeDashoffset: len }, { strokeDashoffset: 0, ease: "none", scrollTrigger: { trigger: p.closest(".final"), start: "top 85%", end: "bottom 70%", scrub: 0.5 } });
    });

    // Retour d'état : quand le dossier ou le rôle change dans le simulateur, les lignes recalculées l'indiquent.
    window.PULS_MOTION.rows = (tbody) => {
      if (tbody) g.from(tbody.children, { autoAlpha: 0, x: -10, duration: 0.35, stagger: 0.03, ease: "power2.out" });
    };

    return () => { window.PULS_MOTION.rows = () => {}; };
  });

  // Les polices et les images changent la hauteur des sections : on recalcule les déclencheurs.
  window.addEventListener("load", () => ST.refresh());
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => ST.refresh());
})();
