/* Arbor Learning 2.0 · espaces de l'application (ordinateur d'abord, téléphone aussi).
   Huit espaces : Mon espace · Explorer · Mon apprentissage · Studio pédagogique · Pratiquer · Ma connaissance ·
   Compagnon Arbor · Progression et mémoire. Ce module compose les moteurs existants (Mastery, SRS, Insight, Obs,
   Parcours) ; il n'invente aucune donnée : tout vient des cours de l'apprenant, sur son appareil.
   - Ma connaissance : l'arbre de savoir vivant (chaque branche = un chapitre, chaque feuille = une notion, sa couleur =
     son état réel), les prérequis détectés par Insight, et ce qu'il faut consolider.
   - Compagnon : répond en cherchant dans les cours de l'apprenant et cite ses sources ; sans passage trouvé, il le dit.
   - Progression et mémoire : la courbe d'oubli estimée par FSRS (une estimation, pas une certitude). */
(function () {
  let d = null;
  const NAV = [
    ['home', '#/', 'house-simple', 'Mon espace'],
    ['explorer', '#/explorer', 'compass', 'Explorer'],
    ['courses', '#/cours', 'books', 'Mon apprentissage'],
    ['studio', '#/studio', 'pencil-ruler', 'Studio pédagogique'],
    ['pratiquer', '#/pratiquer', 'barbell', 'Pratiquer'],
    ['connaissance', '#/connaissance', 'tree-structure', 'Ma connaissance'],
    ['compagnon', '#/compagnon', 'chats-circle', 'Compagnon Arbor'],
    ['progress', '#/progression', 'chart-line-up', 'Progression'],
  ];
  const ROUTES = { explorer: 'explorer', studio: 'studio', pratiquer: 'pratiquer', connaissance: 'connaissance', compagnon: 'compagnon', memoire: 'progress' };
  const plural = (n, one, many = `${one}s`) => `${n} ${n > 1 ? many : one}`;
  // V2 : le titre d'un espace est exactement le nom du menu (js/v3-app.js)
  const NOMS = { explorer: 'Nouveau sujet', studio: 'Créer un parcours', pratiquer: 'S’entraîner', connaissance: 'Mon arbre', compagnon: 'Chercher dans mes cours' };
  const nom = (k, avant) => (window.V2 && V2.on() ? NOMS[k] : avant);
  const head = (eyebrow, title, sub, right = '') => `<header class="d2-head"><div><p class="d2-eyebrow">${eyebrow}</p><h1>${title}</h1>${sub ? `<p class="d2-sub">${sub}</p>` : ''}</div>${right ? `<div class="d2-head-r">${right}</div>` : ''}</header>`;
  const card = (cls, i, title, body, link = '') => `<section class="b-card ${cls}" style="--i:${i}"><header class="b-h"><h2>${title}</h2>${link}</header>${body}</section>`;
  const empty = (icon, t) => `<p class="b-empty">${d.ic(icon)}<span>${t}</span></p>`;
  const tile = (attrs, icon, t, s) => `<${attrs.startsWith('href') ? 'a' : 'button type="button"'} class="sp-tile" ${attrs}><span class="sp-ico">${d.ic(icon)}</span><span><b>${t}</b><small>${s}</small></span></${attrs.startsWith('href') ? 'a' : 'button'}>`;

  /* Barre latérale Learning (ordinateur) : huit espaces, puis les espaces professionnels si le compte en a */
  function sideNav(active) {
    const link = ([k, h, i, l]) => `<a href="${h}" data-sp="${k}" title="${l}" ${k === active ? 'aria-current="page"' : ''}>${d.ic(i, k === active)}<span>${l}</span></a>`;
    // Deux sections nommées (Apprendre, S'exercer) : mêmes huit espaces, mêmes liens, même ordre (raccourcis 1 à 8 inchangés)
    return `<nav class="sp-nav" aria-label="Espaces Arbor"><p class="sp-sec" aria-hidden="true">Apprendre</p>${NAV.slice(0, 4).map(link).join('')}<div class="sp-rule" aria-hidden="true"></div><p class="sp-sec" aria-hidden="true">S’exercer</p>${NAV.slice(4).map(link).join('')}</nav>`;
  }
  function paintNav(active) {
    const box = document.getElementById('spNav');
    if (!box) return;
    box.querySelectorAll('[data-sp]').forEach((a) => { if (a.dataset.sp === active) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
  }

  const allNotions = (state) => state.subjects.flatMap((s) => Mastery.notions(s).map((x) => ({ ...x, s })));

  /* ---------- Cadre des espaces (v3) : colonne principale + panneau « À côté » ----------
     Le panneau ne montre que des données réelles de l'appareil (révisions dues, notions fragiles, semaine de révisions)
     et des liens vers les vrais espaces ; rien d'inventé, rien de décoratif. Sous 1200 px, il passe sous le contenu. */
  const SP_ICON = { home: 'house-simple', explorer: 'compass', courses: 'books', studio: 'pencil-ruler', pratiquer: 'barbell', connaissance: 'tree-structure', compagnon: 'chats-circle', progress: 'chart-line-up' };
  function sansFiche(state, n = 4) {
    return allNotions(state).filter((x) => !x.n.fiche).slice(0, n);
  }
  function rail(state, sp) {
    const ns = allNotions(state);
    const due = ns.filter((x) => x.n.srs && x.n.srs.last != null && SRS.isDue(x.n.srs)).length;
    const fragile = ns.filter((x) => x.state === 'fragile').length;
    const c = Mastery.counts(ns), done = (c.mastered || 0) + (c.exercised || 0);
    const week = SRS.last7(state.stats || {}), total = week.reduce((a, w) => a + w.reviews, 0), max = Math.max(1, ...week.map((w) => w.reviews));
    const todo = [];
    if (due) todo.push(`<button type="button" class="sr-todo" data-act="session-start">${d.ic('play', true)}<span><b>${plural(due, 'révision')} à faire</b><small>Au bon moment, pour retenir</small></span>${d.ic('caret-right')}</button>`);
    if (fragile) todo.push(`<a class="sr-todo" href="#/pratiquer">${d.ic('warning-circle', true)}<span><b>${plural(fragile, 'notion fragile', 'notions fragiles')}</b><small>À reprendre dans Pratiquer</small></span>${d.ic('caret-right')}</a>`);
    const nf = sansFiche(state, 1)[0];
    if (nf) todo.push(`<a class="sr-todo" href="#/apprendre/${nf.s.id}/${nf.n.id}">${d.ic('path', true)}<span><b>Parcours guidé : ${d.esc(nf.n.title).slice(0, 34)}</b><small>Situation, explication, exercices</small></span>${d.ic('caret-right')}</a>`);
    if (!state.subjects.length) todo.push(`<a class="sr-todo" href="#/explorer">${d.ic('compass', true)}<span><b>Commencer un premier sujet</b><small>Un thème, une question ou un document</small></span>${d.ic('caret-right')}</a>`);
    if (!todo.length) todo.push(`<button type="button" class="sr-todo" data-act="quick-start">${d.ic('lightning', true)}<span><b>5 minutes d’entraînement libre</b><small>Rien n’est dû : on garde la main</small></span>${d.ic('caret-right')}</button>`);
    const go = NAV.filter(([k]) => k !== sp).map(([k, h, i, l]) => `<a href="${h}">${d.ic(i)}<span>${l}</span></a>`).join('');
    return `<aside class="sp-rail" aria-label="À côté">
      <section class="sr-card"><h2 class="sr-h">À faire maintenant</h2><div class="sr-todos">${todo.join('')}</div></section>
      <section class="sr-card"><h2 class="sr-h">Ta semaine</h2>
        <div class="sr-week" role="img" aria-label="${plural(total, 'révision')} ces 7 derniers jours">${week.map((w) => `<span style="--h:${Math.round((w.reviews / max) * 100)}%"><i></i><small>${d.esc(w.label)}</small></span>`).join('')}</div>
        <dl class="sr-kv"><div><dt>Révisions</dt><dd class="num">${total}</dd></div><div><dt>Notions</dt><dd class="num">${c.total}</dd></div><div><dt>Maîtrisées</dt><dd class="num">${done}</dd></div></dl></section>
      <section class="sr-card sr-go"><h2 class="sr-h">Aller vite</h2><nav class="sr-links" aria-label="Autres espaces">${go}</nav></section>
    </aside>`;
  }
  // Pose le cadre après le rendu : les écouteurs déjà branchés suivent les éléments déplacés
  function frame(app, state, sp) {
    if (window.V2 && V2.on()) return; // V2 : pas de panneau « À côté », ses liens sont dans la barre et les trois espaces
    const root = app.querySelector(':scope > .d2.sp');
    if (!root || root.querySelector(':scope > .sp-main')) return;
    const main = document.createElement('div'); main.className = 'sp-main';
    [...root.children].filter((e) => !e.matches('.d2-head')).forEach((e) => main.appendChild(e));
    root.appendChild(main);
    root.insertAdjacentHTML('beforeend', rail(state, sp));
    root.classList.add('sp-framed');
    // L'arbre a besoin de toute la largeur : le panneau passe dessous
    if (sp === 'connaissance') root.classList.add('sp-wide');
    const h = root.querySelector('.d2-head');
    if (h && !h.querySelector('.d2-ico') && SP_ICON[sp]) h.insertAdjacentHTML('afterbegin', `<span class="d2-ico" aria-hidden="true">${d.ic(SP_ICON[sp], true)}</span>`);
  }
  const framed = (fn, sp) => function (app, state, ...rest) { const r = fn(app, state, ...rest); try { frame(app, state, sp); } catch (e) { /* le cadre est un plus : jamais une panne */ } return r; };
  // Liste « construire un parcours pour… » : de vraies notions de l'appareil, qui mènent à l'écran de construction
  const aConstruire = (state) => {
    const xs = sansFiche(state, 4);
    return xs.length ? `<ul class="sp-list sp-build">${xs.map((x) => `<li><a href="#/apprendre/${x.s.id}/${x.n.id}">${d.ic('sparkle')}<b>${d.esc(x.n.title)}</b><small>${d.esc(x.s.title)} · construire le parcours</small></a></li>`).join('')}</ul>` : '';
  };

  /* ---------- Explorer : commencer un nouveau domaine ---------- */
  function explorer(app, state, prefill = '') {
    const subs = state.subjects;
    app.innerHTML = `<div class="d2 sp">${head('Explorer', nom('explorer', 'Que veux-tu apprendre ?'), 'Donne un point de départ. Arbor le découpe en notions, te les explique, puis te fait pratiquer.')}
      <form class="ex-start" id="exStart">
        <label class="ex-q"><span>Un sujet, une question ou un objectif</span><input class="input" name="q" required maxlength="200" value="${d.esc(String(prefill || '').slice(0, 200))}" placeholder="Les fractions · Pourquoi le ciel est bleu ? · Apprendre les boucles en Python" autocomplete="off" /></label>
        <label><span>Ton niveau</span><select class="input" name="niveau"><option value="debutant">Je découvre</option><option value="intermediaire">J’ai des bases</option><option value="avance">Je veux approfondir</option></select></label>
        <label><span>Ton intention</span><select class="input" name="intention"><option value="comprendre">Comprendre vraiment</option><option value="examen">Réussir un examen</option><option value="pratique">M’en servir au travail</option><option value="curiosite">Par curiosité</option></select></label>
        <button class="btn">${d.ic('sparkle')}Commencer</button>
      </form>
      <p class="b-note">${d.ic('shield-check')} Arbor part d’une source ouverte réelle (Wikipédia, citée) ou de tes documents, jamais d’une source inventée.</p>
      <div class="sp-tiles">
        ${tile('data-act="new-subject"', 'plus-circle', 'Un nouveau sujet', 'Donne un thème : Arbor prépare un cours sourcé, notion par notion')}
        ${tile('data-act="import-pdf"', 'file-arrow-up', 'Mon document', 'Un cours, un manuel, une fiche produit : étudié tel quel, avec ses pages')}
        ${tile('href="#/apprendre/demo"', 'path', 'Découvrir un parcours', 'Un exemple, une explication, puis la pratique : l’apprentissage Arbor en 5 minutes')}
        ${tile('data-act="door" data-entry="conversation"', 'chats-circle', 'En discutant', 'Dis ce que tu veux comprendre ; Pousse t’aide à le structurer')}
      </div>
      ${subs.length ? `<section class="b-card" style="--i:4"><header class="b-h"><h2>Tes domaines</h2></header><ul class="sp-subs">${subs.map((s) => { const c = Mastery.counts(Mastery.notions(s)); return `<li><a href="#/s/${s.id}/${s.root.id}"><span class="sp-dot" style="--c:${s.color}"></span><b>${d.esc(s.title)}</b><small class="num">${c.total} notion${c.total > 1 ? 's' : ''} · ${c.mastered + (c.exercised || 0)} maîtrisée${c.mastered + (c.exercised || 0) > 1 ? 's' : ''}</small></a></li>`; }).join('')}</ul></section>` : ''}
    </div>`;
    bindExplorer(app);
  }

  function bindExplorer(app) {
    const f = app.querySelector('#exStart');
    if (!f) return;
    f.onsubmit = (e) => {
      e.preventDefault();
      const q = f.elements.q.value.trim();
      if (!q) return;
      const question = /\?$|^(pourquoi|comment|qu['’]est|quel|quelle|est-ce)/i.test(q);
      const objectif = /^(apprendre|savoir|maîtriser|réussir|comprendre|être capable)/i.test(q);
      const titre = q.replace(/^(apprendre|savoir|maîtriser|comprendre)\s+(à\s+|les?\s+|la\s+|l['’]\s*)?/i, '').replace(/\?$/, '').trim() || q;
      const r = d.creerSujet(titre.charAt(0).toUpperCase() + titre.slice(1), { niveau: f.elements.niveau.value, intention: f.elements.intention.value, ...(question ? { question: q } : {}), ...(objectif ? { objectif: q } : {}) });
      d.go(`#/apprendre/${r.sid}/${r.nid}`);
    };
  }

  /* ---------- Studio pédagogique : construire ses propres parcours ---------- */
  function studio(app, state) {
    const withFiche = allNotions(state).filter((x) => x.n.fiche).length;
    app.innerHTML = `<div class="d2 sp">${head('Studio pédagogique', nom('studio', 'Construis tes parcours'), 'Pars d’un plan, d’un document ou d’un programme. Arbor ne sert un parcours guidé que depuis une fiche vérifiée ; le reste reste en lecture et en révision.')}
      <div class="sp-tiles">
        ${tile('data-act="new-subject"', 'tree-structure', 'Depuis un plan ou un programme', 'Des thèmes, un plan indenté : chaque ligne devient une partie')}
        ${tile('data-act="import-pdf"', 'file-text', 'Depuis un document', 'PDF analysé localement ; les passages hors cours restent à part')}
        ${tile('data-act="door" data-entry="dicter"', 'microphone', 'Depuis ce que je sais', 'Dicte ou écris : Arbor structure, tu valides')}
      </div>
      <section class="b-card" style="--i:3"><header class="b-h"><h2>Parcours guidés disponibles</h2></header>
        ${withFiche ? `<p class="b-note">${plural(withFiche, 'notion')} avec une fiche vérifiée : situation, confusions, exercices et transfert.</p>` : `<div class="sp-empty">${d.ic('seal-check', true)}<div><b>Aucun parcours pour l’instant</b><p>Un parcours se construit notion par notion, à partir d’une fiche vérifiée. Essaie l’exemple, ou lance-en un sur une de tes notions.</p><div class="row-btns"><a class="btn sm" href="#/apprendre/demo">${d.ic('play', true)}Essayer l’exemple</a><button type="button" class="btn sm ghost" data-act="import-pdf">${d.ic('file-arrow-up')}Importer un document</button></div></div></div>`}
        ${aConstruire(state)}</section>
    </div>`;
  }

  /* ---------- Pratiquer ---------- */
  function pratiquer(app, state) {
    const ns = allNotions(state);
    const ov = { due: ns.filter((x) => x.n.srs && x.n.srs.last != null && SRS.isDue(x.n.srs)).length };
    const fragile = ns.filter((x) => x.state === 'fragile').slice(0, 6);
    const parcours = ns.filter((x) => x.n.fiche).slice(0, 6);
    const due = (ov && ov.due) || 0;
    app.innerHTML = `<div class="d2 sp">${head('Pratiquer', nom('pratiquer', 'S’entraîner, pour de vrai'), 'Retrouver de mémoire, appliquer dans une situation, transférer ailleurs : c’est ce qui fait tenir une connaissance.')}
      <div class="dbento">
        ${card('b-w5', 0, 'Révisions du jour', `<div class="b-big"><b class="num">${due}</b><span>${due ? `carte${due > 1 ? 's' : ''} à retrouver de mémoire, au bon moment` : 'rien à réviser maintenant'}</span></div>
          ${due ? '<button type="button" class="btn" data-act="session-start">Commencer</button>' : '<button type="button" class="btn ghost" data-act="quick-start">5 minutes d’entraînement libre</button>'}`)}
        ${card('b-w7', 1, 'Notions fragiles', fragile.length ? `<ul class="sp-list">${fragile.map((x) => `<li><a href="#/s/${x.s.id}/${x.n.id}"><span class="st-dot" style="--sc:${Mastery.STATES[x.state].c}"></span><b>${d.esc(x.n.title)}</b><small>${d.esc(Mastery.reasonOf(x.n, x.state))}</small></a></li>`).join('')}</ul>` : `<div class="sp-empty ok">${d.ic('check-circle', true)}<div><b>Rien de fragile</b><p>Ta mémoire tient sur tout ce que tu as révisé. Garde le rythme avec quelques minutes libres.</p><button type="button" class="btn sm ghost" data-act="quick-start">${d.ic('lightning', true)}5 minutes libres</button></div></div>`)}
        ${card('b-w6', 2, 'Parcours guidés', parcours.length ? `<ul class="sp-list">${parcours.map((x) => `<li><a href="#/apprendre/${x.s.id}/${x.n.id}">${d.ic('path')}<b>${d.esc(x.n.title)}</b><small>${d.esc(x.s.title)}</small></a></li>`).join('')}</ul>` : `${aConstruire(state) || empty('path', 'Pas encore de parcours sur tes notions.')}<a class="b-more" href="#/apprendre/demo">Essayer la démonstration ${d.ic('arrow-right')}</a>`)}
        ${card('b-w6', 3, 'Mises en situation avec Pousse', `<p class="b-note">${window.Tutor && Tutor.signedIn() ? 'Depuis une notion : dialogue socratique, « Enseigne-moi » ou mise en situation, toujours fondés sur tes passages.' : 'Avec un compte : Pousse te met en situation et diagnostique tes confusions, à partir de tes propres cours.'}</p>`)}
      </div></div>`;
  }

  /* ---------- Ma connaissance : l'arbre de savoir vivant ---------- */
  const DONE = ['mastered', 'exercised'];
  function tree(s, opts = {}) {
    const chapters = s.root.children.filter((c) => c.children.length);
    const loose = s.root.children.filter((c) => !c.children.length);
    const groups = [...chapters.map((c) => ({ c, ns: Insight.leaves(c) })), ...(loose.length ? [{ c: { id: 'loose', title: 'Autres notions' }, ns: loose }] : [])].slice(0, 8);
    const stateOf = new Map(Mastery.notions(s).map((x) => [x.n.id, x.state]));
    const leaves = groups.reduce((a, g) => a + Math.min(g.ns.length, 7), 0) || 1;
    const W = 980, rowH = 30, H = Math.max(320, leaves * rowH + 40), X0 = 70, X1 = 380, X2 = 680;
    let y = 30, paths = [], nodes = [], k = 0;
    const cy = H / 2;
    groups.forEach((g) => {
      const shown = g.ns.slice(0, 7), gy0 = y, gy1 = y + (shown.length - 1) * rowH, gy = (gy0 + gy1) / 2;
      const done = g.ns.filter((n) => DONE.includes(stateOf.get(n.id))).length, pct = g.ns.length ? Math.round((done / g.ns.length) * 100) : 0;
      paths.push(`<path class="kt-p" style="--k:${k++}" d="M${X0},${cy} C${X0 + 160},${cy} ${X1 - 160},${gy} ${X1},${gy}" pathLength="1"/>`);
      nodes.push(`<g class="kt-n kt-ch" style="--k:${k}" transform="translate(${X1},${gy})"><circle r="15"/><text text-anchor="middle" y="36">${d.esc(g.c.title).slice(0, 30)}</text><text class="kt-sub" text-anchor="middle" y="51">${pct} % maîtrisé · ${g.ns.length} notion${g.ns.length > 1 ? 's' : ''}</text></g>`);
      shown.forEach((n, i) => {
        const ny = gy0 + i * rowH, st = stateOf.get(n.id) || 'new';
        paths.push(`<path class="kt-p kt-leafp" style="--k:${k + i * 0.3}" d="M${X1 + 15},${gy} C${X1 + 130},${gy} ${X2 - 130},${ny} ${X2},${ny}" pathLength="1"/>`);
        nodes.push(`<a href="#/s/${s.id}/${n.id}" class="kt-link"><g class="kt-n kt-leaf st-${st}" style="--k:${k + 1 + i * 0.3};--sc:${Mastery.STATES[st].c}" transform="translate(${X2},${ny})"><circle r="${DONE.includes(st) ? 8 : 6}"/>${DONE.includes(st) ? '<path class="kt-bud" d="M0,-14 C6,-14 8,-8 0,-6 C-8,-8 -6,-14 0,-14Z"/>' : ''}<text x="16" y="4">${d.esc(n.title).slice(0, 40)}</text><title>${d.esc(n.title)} : ${Mastery.STATES[st].label}</title></g></a>`);
      });
      if (g.ns.length > 7) nodes.push(`<text class="kt-more" x="${X2 + 16}" y="${gy1 + rowH - 6}">+ ${g.ns.length - 7} autres</text>`);
      y = gy1 + rowH + 14;
      k += 1;
    });
    // prérequis détectés (Insight) entre notions affichées : liens en pointillé
    const pos = new Map();
    groups.forEach((g) => g.ns.slice(0, 7).forEach((n) => pos.set(n.id, true)));
    const root = `<g class="kt-n kt-root" style="--k:0" transform="translate(${X0},${cy})"><circle r="26"/><text text-anchor="middle" y="48">${d.esc(s.title).slice(0, 28)}</text></g>`;
    return `<svg class="ktree${opts.anim === false ? ' still' : ''}" viewBox="0 0 ${W} ${H}" role="group" aria-label="Arbre de savoir de ${d.esc(s.title)}">${paths.join('')}${root}${nodes.join('')}</svg>`;
  }
  function connaissance(app, state, sel) {
    const subs = state.subjects;
    if (!subs.length) { app.innerHTML = `<div class="d2 sp">${head('Ma connaissance', nom('connaissance', 'Ton arbre de savoir'), 'Il pousse à mesure que tu apprends.')}${empty('tree', 'Commence un domaine dans Explorer : ton arbre apparaîtra ici.')}</div>`; return; }
    const s = subs.find((x) => x.id === sel) || subs[0];
    const ns = Mastery.notions(s), c = Mastery.counts(ns);
    const A = Insight.analyze(s);
    const prereqs = [];
    (A.rel || []).forEach((r) => { if (r.kind === 'prerequis' || r.type === 'prerequis') prereqs.push(r); });
    const stOf = new Map(ns.map((x) => [x.n.id, x.state]));
    const toDeepen = ns.filter((x) => ['fragile', 'due', 'memorized', 'applied', 'learning'].includes(x.state)).slice(0, 6);
    app.innerHTML = `<div class="d2 sp">${head('Ma connaissance', nom('connaissance', 'Ton arbre de savoir'), 'Chaque branche est un chapitre, chaque feuille une notion. Sa couleur dit ce que tes preuves montrent, pas ce que tu as lu.',
      subs.length > 1 ? `<div class="d2-seg">${subs.slice(0, 5).map((x) => `<a href="#/connaissance/${x.id}" ${x.id === s.id ? 'aria-current="page"' : ''}>${d.esc(x.title).slice(0, 22)}</a>`).join('')}</div>` : '')}
      <section class="kt-card" aria-label="Arbre de savoir">
        <header class="kt-head"><h2>${d.esc(s.title)}</h2><ul class="kt-legend">${['mastered', 'exercised', 'memorized', 'learning', 'fragile', 'new'].map((k) => `<li><i style="--sc:${Mastery.STATES[k].c}"></i>${Mastery.STATES[k].short}<b class="num">${c[k] || 0}</b></li>`).join('')}</ul></header>
        <div class="kt-view" role="group" aria-label="Affichage de l’arbre"><button type="button" data-kt="plan" aria-pressed="true">${d.ic('tree-structure')}Plan</button><button type="button" data-kt="3d" aria-pressed="false">${d.ic('cube')}Vue 3D</button></div>
        ${window.V2 && V2.on() ? `<div class="kt-moi" style="--pc:${V2.teinte(s)}">${V2.arbre(ns, { size: 260, graine: s.id, label: `${s.title} : une feuille par notion` })}</div>` : ''}
        <div class="kt-scroll">${tree(s)}</div>
        <div class="kt-3d" hidden></div>
        <div class="kt-keys" hidden><span>Mettre en avant :</span>${[['m', 'Maîtrisées'], ['f', 'À revoir'], ['d', 'En cours ou à découvrir']].map(([k, l]) => `<button type="button" class="t3-k" data-s="${k}" aria-pressed="false"><i class="k-${k}"></i>${l}</button>`).join('')}<small>${matchMedia('(hover: hover)').matches ? 'Survole une feuille pour la nommer, clique pour l’ouvrir.' : 'Touche une feuille pour l’ouvrir.'} La vue Plan reste la référence au clavier.</small></div>
      </section>
      <div class="dbento">
        ${card('b-w6', 1, 'À approfondir', toDeepen.length ? `<ul class="sp-list">${toDeepen.map((x) => `<li><a href="#/s/${s.id}/${x.n.id}"><span class="st-dot" style="--sc:${Mastery.STATES[x.state].c}"></span><b>${d.esc(x.n.title)}</b><small>${Mastery.STATES[x.state].label}</small></a></li>`).join('')}</ul>` : empty('check-circle', 'Rien à approfondir pour l’instant.'))}
        ${card('b-w6', 2, 'Relations entre notions', (A.rel || []).length ? `<p class="b-note">${plural((A.rel || []).length, 'lien détecté', 'liens détectés')} à partir des termes employés (« Pourquoi ce lien ? » dans la carte du cours). Un prérequis fragile explique souvent l’erreur suivante.</p><a class="b-more" href="#/s/${s.id}/${s.root.id}/carte">Voir la carte du cours ${d.ic('arrow-right')}</a>` : empty('graph', 'Pas encore assez de texte pour relier les notions.'))}
      </div></div>`;
    tree3d(app, s);
  }

  /* Vue 3D à la demande : Three.js n'est chargé qu'au clic, après un test WebGL ; sinon le bouton l'explique */
  function tree3d(app, s) {
    const btns = [...app.querySelectorAll('.kt-view button')], box = app.querySelector('.kt-3d'), plan = app.querySelector('.kt-scroll'), keys = app.querySelector('.kt-keys');
    if (!box) return;
    const probe = document.createElement('canvas');
    const gl = !!(probe.getContext('webgl2') || probe.getContext('webgl'));
    const b3 = btns.find((b) => b.dataset.kt === '3d');
    if (!gl) { b3.disabled = true; b3.title = 'Ton navigateur n’affiche pas la 3D (WebGL indisponible) : la vue Plan montre le même arbre.'; return; }
    let mod = null, ctl = null, sel = null;
    const show = async (v) => {
      btns.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.kt === v)));
      plan.hidden = v === '3d'; box.hidden = keys.hidden = v !== '3d';
      if (v !== '3d') { if (mod) mod.close(); ctl = null; return; }
      box.classList.add('loading');
      try { mod = mod || await import(new URL('js/tree3d-app.js', document.baseURI).href); }
      catch (e) { box.classList.remove('loading'); box.innerHTML = '<p class="b-note">La vue 3D n’a pas pu se charger. La vue Plan montre le même arbre.</p>'; return; }
      box.classList.remove('loading');
      const stateOf = new Map(Mastery.notions(s).map((x) => [x.n.id, x.state]));
      const chapters = s.root.children.filter((c) => c.children.length), loose = s.root.children.filter((c) => !c.children.length);
      const groups = [...chapters.map((c) => ({ title: c.title, ns: Insight.leaves(c) })), ...(loose.length ? [{ title: 'Autres notions', ns: loose }] : [])]
        .map((g) => ({ title: g.title, ns: g.ns.map((n) => ({ id: n.id, title: n.title, state: stateOf.get(n.id) || 'new' })) }));
      ctl = mod.open(box, groups, { onOpen: (id) => d.go(`#/s/${s.id}/${id}`) });
      if (sel) ctl.highlight(sel);
    };
    btns.forEach((b) => { b.onclick = () => show(b.dataset.kt); });
    keys.querySelectorAll('.t3-k').forEach((k) => { k.onclick = () => {
      sel = sel === k.dataset.s ? null : k.dataset.s;
      keys.querySelectorAll('.t3-k').forEach((o) => o.setAttribute('aria-pressed', String(o.dataset.s === sel)));
      if (ctl) ctl.highlight(sel);
    }; });
  }

  /* ---------- Compagnon : réponses sourcées dans tes cours ---------- */
  const norm = (t) => String(t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  const STOP = new Set('le la les un une des de du et ou a au aux en est que qui quoi comment pourquoi quel quelle quels quelles dans pour par sur avec sans ce cette ces se sa son ses mon ma mes ton ta tes il elle on nous vous ils elles ne pas plus est sont etre avoir fait faire'.split(' '));
  const words = (t) => norm(t).split(/[^a-z0-9]+/).filter((w) => w.length > 2 && !STOP.has(w));
  function chercher(state, q) {
    const qs = [...new Set(words(q))];
    if (!qs.length) return [];
    const out = [];
    state.subjects.forEach((s) => Store.walk(s.root, (n) => {
      const parts = [n.title, n.notes, (n.keyPoints || []).join('. '), n.explain].filter(Boolean).join('\n');
      if (!parts.trim()) return;
      const w = words(parts), set = new Set(w);
      const hit = qs.filter((x) => set.has(x) || w.some((y) => y.startsWith(x.slice(0, 5)))).length;
      if (!hit) return;
      const title = words(n.title).filter((x) => qs.includes(x)).length;
      // passage : la phrase qui contient le plus de mots de la question
      const phrases = parts.split(/(?<=[.!?])\s+|\n+/).filter((p) => p.trim().length > 20);
      const best = phrases.map((p) => ({ p, sc: words(p).filter((x) => qs.includes(x)).length })).sort((a, b) => b.sc - a.sc)[0];
      out.push({ s, n, score: hit / qs.length + title * 0.5, extrait: best ? best.p.trim().slice(0, 320) : '' });
    }));
    return out.sort((a, b) => b.score - a.score).slice(0, 5);
  }
  function compagnon(app, state, q = '') {
    const res = q ? chercher(state, q) : [];
    const signed = window.Tutor && Tutor.signedIn();
    app.innerHTML = `<div class="d2 sp">${head('Compagnon Arbor', nom('compagnon', 'Pose ta question'), 'Pose une question : Arbor cherche dans tes cours, cite le passage, et le dit s’il ne trouve rien.')}
      <form class="cp-ask" id="cpAsk"><span class="cp-orb" aria-hidden="true">${d.ic('plant', true)}</span><input class="input" name="q" value="${d.esc(q)}" placeholder="Pose une question sur tes cours…" aria-label="Ta question" autocomplete="off" /><button class="btn">${d.ic('magnifying-glass')}Chercher</button></form>
      <ul class="cp-promise" aria-label="Ce que fait le compagnon"><li>${d.ic('books')}Répond depuis tes cours</li><li>${d.ic('quotes')}Cite chaque source</li><li>${d.ic('prohibit')}N’invente rien</li></ul>
      ${q ? (res.length ? `<section class="cp-res" aria-live="polite"><p class="b-note">${plural(res.length, 'passage')} de tes cours</p>${res.map((r, i) => `<article class="cp-item" style="--i:${i}">
          <p class="cp-src"><span class="lcp-n">${i + 1}</span> ${d.esc(r.s.title)} › <b>${d.esc(r.n.title)}</b>${r.n.src && r.n.src.pages && r.n.src.pages.length ? ` <span class="mono">p. ${r.n.src.pages.join(', ')}</span>` : ''}</p>
          ${r.extrait ? `<blockquote>${d.esc(r.extrait)}</blockquote>` : ''}
          <div class="row-btns"><a class="btn sm ghost" href="#/s/${r.s.id}/${r.n.id}">${d.ic('arrow-square-out')}Ouvrir la notion</a>${r.n.fiche ? `<a class="btn sm" href="#/apprendre/${r.s.id}/${r.n.id}">${d.ic('path')}Pratiquer</a>` : ''}${signed ? `<button type="button" class="btn sm ghost" data-cp-talk="${r.s.id}|${r.n.id}">${d.ic('chats-circle')}En parler avec Pousse</button>` : ''}</div>
        </article>`).join('')}</section>` : `<section class="cp-res">${empty('magnifying-glass', 'Rien dans tes cours ne répond à cette question. Ajoute un document ou un sujet dans Explorer : le compagnon ne répond qu’à partir de sources.')}</section>`) : ''}
      ${!q ? (() => {
        // page vide : des questions concrètes tirées de tes propres notions (fragiles d'abord), sinon un départ
        const ns = state.subjects.flatMap((s) => Mastery.notions(s).map((x) => ({ s, n: x.n, st: x.state }))).filter((x) => x.n && x.n.title);
        ns.sort((a, b) => (a.st === 'fragile' ? -1 : 0) - (b.st === 'fragile' ? -1 : 0));
        const pick = ns.slice(0, 4);
        return pick.length ? `<section class="cp-sugg"><h2 class="cp-sugg-h">Par exemple, sur tes cours</h2><nav class="link-rows">${pick.map((x) => `<a href="#/compagnon/${encodeURIComponent(`Qu’est-ce que « ${x.n.title} » ?`)}">${d.ic(x.st === 'fragile' ? 'warning-circle' : 'chat-circle-text')}<span><b>Qu’est-ce que « ${d.esc(x.n.title)} » ?</b><small>${d.esc(x.s.title)}${x.st === 'fragile' ? ', notion fragile' : ''}</small></span>${d.ic('caret-right')}</a>`).join('')}</nav></section>`
          : `<section class="cp-sugg">${empty('compass', 'Le compagnon répond à partir de tes cours. Commence par un sujet ou un document dans Explorer.')}<a class="btn sm" href="#/explorer">${d.ic('compass')}Aller dans Explorer</a></section>`;
      })() : ''}
      ${q && signed && res.length ? `<div class="row-btns"><button type="button" class="btn" id="cpIA">${d.ic('sparkle')}Demander une explication au compagnon</button></div><div id="cpAnswer" aria-live="polite"></div>` : ''}
      ${!signed ? `<p class="b-note">${d.ic('info')} Avec un compte, Pousse peut aussi expliquer, te mettre en situation et diagnostiquer tes confusions, toujours à partir de tes passages.</p>` : ''}
    </div>`;
    app.querySelector('#cpAsk').onsubmit = (e) => { e.preventDefault(); const v = e.target.elements.q.value.trim(); d.go(`#/compagnon/${encodeURIComponent(v)}`); };
    const ia = app.querySelector('#cpIA');
    if (ia) ia.onclick = async () => {
      const box = app.querySelector('#cpAnswer'); ia.disabled = true;
      box.innerHTML = `<p class="b-note">${d.ic('hourglass')} Le compagnon lit tes passages…</p>`;
      try {
        const st = state.subjects.flatMap((s) => Mastery.notions(s).map((x) => x.state));
        const contexte = `${st.filter((x) => x === 'fragile').length} notion(s) fragile(s), ${st.filter((x) => ['mastered', 'exercised'].includes(x)).length} maîtrisée(s)`;
        const r = await Universel.compagnon(q, res, contexte);
        box.innerHTML = r.repond ? `<article class="cp-item cp-ai"><p class="cp-src">${d.ic('sparkle')} <b>Compagnon Arbor</b> · réponse fondée sur tes cours</p><p>${d.esc(r.reponse)}</p>
            ${r.citations.map((c) => `<blockquote>${d.esc(c.extrait)}<cite>${c.ref ? `<a href="#/s/${c.ref.sid}/${c.ref.nid}">${d.esc(c.ref.titre)}</a>` : ''}</cite></blockquote>`).join('')}
            ${r.exercice ? `<div class="cp-ex"><b>${d.ic('barbell')} À toi</b><p>${d.esc(r.exercice)}</p>${r.attendu ? `<details><summary>Voir la réponse attendue</summary><p>${d.esc(r.attendu)}</p></details>` : ''}</div>` : ''}
            ${r.approfondir.length ? `<p class="cp-more">Pour approfondir : ${r.approfondir.map((x) => `<a href="#/compagnon/${encodeURIComponent(x)}">${d.esc(x)}</a>`).join(' · ')}</p>` : ''}</article>`
          : `<article class="cp-item"><p class="cp-src">${d.ic('info')} <b>Information absente de tes sources</b></p><p>${d.esc(r.absent)}</p><a class="btn sm ghost" href="#/explorer">${d.ic('compass')}Ajouter une source dans Explorer</a></article>`;
      } catch (x) { box.innerHTML = `<p class="b-note">${d.esc(x.message)}</p>`; ia.disabled = false; }
    };
    app.querySelectorAll('[data-cp-talk]').forEach((b) => { b.onclick = () => { const [sid, nid] = b.dataset.cpTalk.split('|'); d.talk(sid, nid); }; });
  }

  /* ---------- Progression et mémoire : la courbe d'oubli estimée ---------- */
  function memoryCurve(state) {
    const cards = allNotions(state).map((x) => x.n.srs).filter((c) => c && c.last != null);
    if (!cards.length) return null;
    const days = 30, now = Date.now(), pts = [];
    for (let t = 0; t <= days; t++) pts.push(cards.reduce((a, c) => a + SRS.retrievability(c, now + t * SRS.DAY), 0) / cards.length);
    const W = 560, H = 160, path = pts.map((v, i) => `${i ? 'L' : 'M'}${((i / days) * W).toFixed(1)},${(H - 10 - v * (H - 30)).toFixed(1)}`).join(' ');
    return { n: cards.length, now: Math.round(pts[0] * 100), in7: Math.round(pts[7] * 100), in30: Math.round(pts[30] * 100),
      svg: `<svg class="mem-curve" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="Mémoire estimée sur 30 jours sans révision : ${Math.round(pts[0] * 100)} % aujourd’hui, ${Math.round(pts[30] * 100)} % dans 30 jours"><path class="sap-fill" d="${path} L${W},${H} L0,${H} Z"/><path class="sap-line" d="${path}" pathLength="1"/></svg>` };
  }
  function memoryBlock(state) {
    const m = memoryCurve(state);
    return `<section class="b-card b-w12 mem-card" style="--i:0"><header class="b-h"><h2>Ta mémoire dans les 30 prochains jours</h2><span class="d2-pill amber">${d.ic('info')} Estimation FSRS, pas une certitude</span></header>
      ${m ? `<div class="mem-row"><dl class="hero-kv mem-kv"><div><dt>Aujourd’hui</dt><dd class="num">${m.now} %</dd></div><div><dt>Dans 7 jours</dt><dd class="num">${m.in7} %</dd></div><div><dt>Dans 30 jours</dt><dd class="num">${m.in30} %</dd></div><div><dt>Notions suivies</dt><dd class="num">${m.n}</dd></div></dl>${m.svg}</div>
        <p class="b-note">Si tu ne révises plus rien. Chaque révision au bon moment remonte la courbe et l’aplatit : c’est ce que planifient tes séances.</p>` : empty('brain', 'La courbe apparaîtra après tes premières révisions.')}</section>`;
  }

  window.Spaces = { NAV, NOMS, ROUTES, sideNav, paintNav, explorer: framed(explorer, 'explorer'), studio: framed(studio, 'studio'), pratiquer: framed(pratiquer, 'pratiquer'), connaissance: framed(connaissance, 'connaissance'), compagnon: framed(compagnon, 'compagnon'), memoryBlock, tree, chercher, rail, use: (deps) => { d = deps; } };
})();
