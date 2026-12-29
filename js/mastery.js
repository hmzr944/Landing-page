/* État pédagogique de chaque notion, et « qu'apprendre maintenant ? ».
   Les états prolongent ceux du planificateur FSRS (open-spaced-repetition : New, Learning, Review, Relearning)
   avec ce qui intéresse l'étudiant : la notion est-elle découverte, fragile, à revoir, vraiment maîtrisée ?
   Règle : terminer une leçon ne rend jamais une notion « maîtrisée ». Seuls les rappels réussis dans le temps
   (stabilité FSRS d'au moins 21 jours, dernière réponse juste) le font. */
(function () {
  const STATES = {
    new: { label: 'Non étudiée', short: 'À découvrir', icon: 'circle-dashed', c: 'var(--st-new)' },
    seen: { label: 'Découverte', short: 'Découverte', icon: 'eye', c: 'var(--st-seen)' },
    learning: { label: 'En apprentissage', short: 'En cours', icon: 'plant', c: 'var(--st-learning)' },
    fragile: { label: 'Fragile', short: 'Fragile', icon: 'warning-circle', c: 'var(--st-fragile)' },
    due: { label: 'À réviser', short: 'À réviser', icon: 'clock-counter-clockwise', c: 'var(--st-due)' },
    mastered: { label: 'Maîtrisée', short: 'Maîtrisée', icon: 'seal-check', c: 'var(--st-mastered)' },
    // Arbor 2 (décisions Q3 et Q7) : la mémoire seule ne suffit plus pour « maîtrisée »
    exercised: { label: 'Mémorisée et exercée', short: 'Exercée', icon: 'barbell', c: 'var(--st-exercised)' },
    memorized: { label: 'Mémorisée, pas encore appliquée', short: 'Mémorisée', icon: 'brain', c: 'var(--st-memorized)' },
    applied: { label: 'Appliquée, à ancrer en mémoire', short: 'Appliquée', icon: 'hand-pointing', c: 'var(--st-applied)' },
  };
  const ORDER = ['mastered', 'exercised', 'memorized', 'applied', 'learning', 'due', 'fragile', 'seen', 'new'];
  const v2 = () => !(window.Flags && !window.Flags.on('arbor2'));
  /* Pratique d'une notion (Arbor 2), tirée du journal : jours de réussite en application et en transfert, et parmi eux
     ceux d'une réponse construite (niveau 4 : réponse courte, mise en ordre ou explication jugée, pas un QCM, Q2). */
  const pratique = (n) => { const ev = n.ev || {}; return { app: ev.app || [], app4: ev.app4 || [], tr: ev.tr || [], tr4: ev.tr4 || [] }; };
  /* Maîtrisée : mémoire prouvée + application ET transfert réussis par des réponses construites, sur au moins 2 jours.
     Mémorisée et exercée (Q7) : mémoire prouvée + au moins 2 applications et 1 transfert réussis, sur 3 jours distincts. */
  function etatPratique(n) {
    const p = pratique(n);
    if (p.app4.length && p.tr4.length && new Set([...p.app4, ...p.tr4]).size >= 2) return 'mastered';
    if (p.app.length >= 2 && p.tr.length >= 1 && new Set([...p.app, ...p.tr]).size >= 3) return 'exercised';
    return 'memorized';
  }
  const DAY = 86400000;

  const lessonOf = (n) => !!(n && ((n.module && (n.module.lessonDone || n.module.learned)) || n.lessonDone));

  /* Preuve de maîtrise : au moins 2 rappels réussis, des jours différents, espacés d'au moins 7 jours,
     et aucune confusion repérée depuis le dernier succès. Données anciennes (avant le journal) : 3 révisions au moins. */
  const toT = (k) => new Date(k + 'T12:00').getTime();
  function proven(n) {
    const ev = n.ev;
    if (!ev) return !!(n.srs && n.srs.reps >= 3);
    const days = ev.recall || [];
    if (days.length < 2) return false;
    if ((toT(days[days.length - 1]) - toT(days[0])) / DAY < 7) return false;
    return !openMisconception(n);
  }
  const openMisconception = (n) => !!(n.ev && (n.ev.mis || []).some((m) => m.at > (n.ev.lastOkAt || 0)));

  /* Pourquoi cet état : une phrase fondée sur les observations, sans prétendre mesurer le cerveau */
  const fmtD = (t) => new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short' }).format(new Date(t));
  function reasonOf(n, state, now = Date.now()) {
    const c = n.srs, ev = n.ev || null;
    const days = (ev && ev.recall) || [];
    const recalls = days.length ? `${days.length} rappel${days.length > 1 ? 's' : ''} juste${days.length > 1 ? 's' : ''}${days.length > 1 ? ` (du ${fmtD(toT(days[0]))} au ${fmtD(toT(days[days.length - 1]))})` : ''}` : 'aucun rappel juste pour l’instant';
    const mem = c ? Math.round(SRS.retrievability(c, now) * 100) : null;
    switch (state) {
      case 'new': return 'Pas encore vue.';
      case 'seen': return 'Leçon faite, mais pas encore retrouvée de mémoire en révision.';
      case 'mastered': {
        const mem = ev ? `${recalls}, mémoire estimée stable ${Math.round(c.s)} jours` : `Révisée ${c.reps} fois avec succès, mémoire estimée stable ${Math.round(c.s)} jours`;
        return v2() ? `${mem} ; appliquée et transférée par des réponses construites.` : `${mem}.`;
      }
      case 'exercised': { const p = pratique(n); return `${recalls} ; ${p.app.length} application${p.app.length > 1 ? 's' : ''} et ${p.tr.length} transfert${p.tr.length > 1 ? 's' : ''} réussis. Pour « maîtrisée » : réussir l’application et le transfert par une réponse construite, pas un choix.`; }
      case 'memorized': return `${recalls} : la mémoire tient. Arbor 2 demande aussi de l’appliquer : fais le parcours de la notion (application, puis transfert).`;
      case 'applied': { const p = pratique(n); return `Appliquée avec succès ${p.app.length} fois ; reste à la retrouver de mémoire dans le temps (2 rappels justes espacés d’au moins 7 jours).`; }
      case 'due': return `Révision prévue : la mémoire estimée est à ${mem} %.`;
      case 'fragile': {
        if (openMisconception(n)) return `Confusion repérée : ${n.ev.mis[n.ev.mis.length - 1].label}.`;
        if (c.illusionAt && now - c.illusionAt < 30 * DAY) return `Répondu « certain » puis faux le ${fmtD(c.illusionAt)}.`;
        if ((c.lapses || 0) >= 2) return `Oubliée ${c.lapses} fois.`;
        if (c.lastG === 1) return 'Oubliée à la dernière révision.';
        return `Mémoire estimée à ${mem} %.`;
      }
      default: {
        const need = days.length >= 2 ? 'il faut encore que la mémoire tienne plus longtemps' : days.length === 1 ? 'il en faut un deuxième, au moins 7 jours plus tard' : 'il faut 2 rappels justes espacés d’au moins 7 jours';
        return `${recalls.charAt(0).toUpperCase() + recalls.slice(1)} ; ${need}.`;
      }
    }
  }

  /* État d'une notion. discovered : une leçon couvrant la notion (elle-même ou un parent) est faite */
  function stateOf(n, discovered, now = Date.now()) {
    const c = n.srs;
    if (!c || c.last == null) return v2() && pratique(n).app.length ? 'applied' : discovered || lessonOf(n) ? 'seen' : 'new';
    const r = SRS.retrievability(c, now);
    const recentIllusion = c.illusions && c.illusionAt && now - c.illusionAt < 30 * DAY;
    // une certitude démentie depuis moins de 30 jours interdit « maîtrisée », même si la stabilité est remontée (fausse maîtrise)
    if (c.s >= 21 && r >= 0.85 && (c.lastG == null || c.lastG >= 3) && !recentIllusion && !SRS.isDue(c, now) && proven(n)) return v2() ? etatPratique(n) : 'mastered';
    if (SRS.isDue(c, now)) return 'due';
    if (openMisconception(n) || ((c.lapses || 0) >= 2 && c.s < 21) || recentIllusion || r < 0.7 || c.lastG === 1) return 'fragile';
    return v2() && pratique(n).app.length ? 'applied' : 'learning';
  }

  /* Toutes les notions d'un sujet, avec leur état (la racine ne compte pas si elle a des enfants) */
  function notions(s, now = Date.now()) {
    const out = [];
    const rec = (n, depth, inLesson) => {
      const disc = inLesson || lessonOf(n);
      // Une notion = une feuille de l'arbre (les chapitres et modules regroupent des notions)
      if (!n.children.length) out.push({ s, n, depth, state: stateOf(n, disc, now) });
      n.children.forEach((c) => rec(c, depth + 1, disc));
    };
    rec(s.root, 0, false);
    return out;
  }
  function counts(list) {
    const c = { total: list.length };
    ORDER.forEach((k) => { c[k] = 0; });
    list.forEach((x) => { c[x.state]++; });
    c.pct = c.total ? Math.round((c.mastered / c.total) * 100) : 0;
    return c;
  }
  function summary(state, now = Date.now()) {
    const per = state.subjects.map((s) => { const list = notions(s, now); return { s, list, c: counts(list) }; });
    const all = per.flatMap((p) => p.list);
    return { per, all, c: counts(all) };
  }

  /* Prochaine leçon utile : module du parcours dans l'ordre (le plus en retard d'abord),
     sinon première partie découpée en notions dont la leçon n'est pas faite. canLesson vient de Lesson.canStart. */
  function nextLesson(state, canLesson) {
    const today = SRS.dayKey();
    const subjects = state.subjects.slice().sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
    for (const s of subjects) {
      if (!s.program) continue;
      const mods = s.root.children.filter((m) => m.module && !lessonOf(m) && canLesson(m));
      const m = mods.find((x) => x.module.date && x.module.date <= today) || mods[0];
      if (m) return { s, n: m, late: !!(m.module.date && m.module.date < today) };
    }
    for (const s of subjects) {
      let hit = null;
      const rec = (n, depth) => {
        if (hit) return;
        if (depth > 0 && n.children.length >= 2 && !lessonOf(n) && canLesson(n)) { hit = n; return; }
        n.children.forEach((c) => rec(c, depth + 1));
      };
      rec(s.root, 0);
      if (hit) return { s, n: hit };
    }
    return null;
  }

  /* « Qu'apprendre maintenant ? » : une seule réponse, dans cet ordre.
     1. Les révisions dues (ce qu'on est en train d'oublier coûte le moins à rattraper maintenant)
     2. Les notions fragiles (oubliées souvent ou crues sues à tort)
     3. Une nouvelle leçon
     4. Des notions découvertes jamais rappelées */
  function plan(state, ov, canLesson) {
    const sum = summary(state);
    const fragile = sum.all.filter((x) => x.state === 'fragile');
    const lesson = nextLesson(state, canLesson);
    const steps = [];
    if (ov.due) steps.push({ kind: 'review', n: ov.due, label: `${ov.due} révision${ov.due > 1 ? 's' : ''}` });
    if (fragile.length) steps.push({ kind: 'fragile', n: Math.min(fragile.length, 8), items: fragile.slice(0, 8), label: `${Math.min(fragile.length, 8)} notion${fragile.length > 1 ? 's' : ''} fragile${fragile.length > 1 ? 's' : ''}` });
    if (lesson) steps.push({ kind: 'lesson', ...lesson, label: `la leçon « ${lesson.n.title} »` });
    if (!ov.due && ov.newToday) steps.push({ kind: 'new', n: ov.newToday, label: `${ov.newToday} nouvelle${ov.newToday > 1 ? 's' : ''} carte${ov.newToday > 1 ? 's' : ''}` });
    return { steps, sum, fragile, lesson };
  }

  /* Charge de révision des 7 prochains jours */
  function forecast(state, days = 7, now = Date.now()) {
    const out = Array.from({ length: days }, (_, i) => ({ k: SRS.dayKey(now + i * DAY), n: 0 }));
    const idx = new Map(out.map((d, i) => [d.k, i]));
    state.subjects.forEach((s) => notions(s, now).forEach(({ n }) => {
      if (!n.srs || n.srs.due == null) return;
      const k = n.srs.due <= now ? out[0].k : SRS.dayKey(n.srs.due);
      if (idx.has(k)) out[idx.get(k)].n++;
    }));
    return out;
  }

  /* Difficulté durable (accueil adaptatif) : lue sur les données existantes, sans toucher à FSRS. Une seule erreur ne
     suffit pas : confusion encore ouverte, au moins deux oublis récents, ou fausse certitude (« je savais ») récente. */
  function struggling(n, now = Date.now()) {
    const c = n && n.srs;
    if (!c || c.last == null) return false;
    const recentIllusion = c.illusions && c.illusionAt && now - c.illusionAt < 30 * DAY;
    return !!(openMisconception(n) || ((c.lapses || 0) >= 2 && c.s < 21) || recentIllusion);
  }

  window.Mastery = { STATES, ORDER, etatPratique, stateOf, reasonOf, proven, notions, counts, summary, nextLesson, plan, forecast, lessonOf, struggling };
})();
