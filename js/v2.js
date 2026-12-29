/* Arbor V2 : trois espaces (Aujourd'hui, Mon programme, Mes progrès) et la barre latérale.
   Compose les moteurs existants (Mastery, SRS, Obs) sans rien inventer : aucune règle pédagogique n'est définie ici.
   Direction : docs/arbor-v2-art-direction.md. Architecture : docs/arbor-v2-ux-architecture.md.
   Interrupteur : Flags « v2 » (?flags=-v2 rend l'interface précédente). */
(function () {
  const on = () => !!(window.Flags && Flags.on('v2'));
  let A = null; // outils prêtés par js/app.js
  const pl = (n, un, des = `${un}s`) => `${n} ${n > 1 ? des : un}`;
  const liste = (xs) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} et ${xs[xs.length - 1]}`);

  /* ---------- Trois faits distincts, lus dans le journal de preuves ---------- */
  const FAITS = [
    ['comprise', 'Comprise', 'au moins deux réponses justes, sans aide', (n) => !!(n.ev && n.ev.ok >= 2)],
    ['appliquee', 'Appliquée', 'au moins un exercice d’application réussi', (n) => !!(n.ev && (n.ev.app || []).length)],
    ['retenue', 'Retenue', 'deux rappels justes à 7 jours d’écart ou plus', (n) => !!(n.ev && Mastery.proven(n))],
  ];
  const faits = (n) => FAITS.map(([k, , , f]) => [k, f(n)]);
  const retenue = FAITS[2][3];
  const aReprendre = (x) => x.state === 'due' || x.state === 'fragile';
  // L'état d'une notion, en mots : une seule information, la plus utile
  const etat = (x) => ({ new: 'À découvrir', seen: 'Leçon faite', learning: 'En cours', fragile: 'Fragile', due: 'À réviser', applied: 'Appliquée', memorized: 'Retenue', exercised: 'Retenue', mastered: 'Maîtrisée' }[x.state]);

  /* ---------- L'arbre : une feuille par notion, toujours à la même place (ordre du cours) ----------
     Vide = à découvrir ; claire = en cours ; pleine = retenue ; contour brique = à revoir. Rien d'autre n'est représenté. */
  const vues = new Map(); // dernier état montré de chaque feuille : seule une feuille qui vient de changer s'anime
  function arbre(list, { size = 96, graine = '', label = '', trace = false, neuves = null } = {}) {
    let h = 7; for (const ch of String(graine)) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    const max = size < 60 ? 9 : size < 200 ? 24 : 60;
    // trop de notions pour la taille : un échantillon régulier, dans le même ordre
    const items = list.length > max ? Array.from({ length: max }, (_, i) => list[Math.floor((i * list.length) / max)]) : list;
    const N = Math.max(1, items.length), cx = size / 2, cy = size * 0.4, fx = cx, fy = size * 0.72, p = (h % 63) / 10;
    const L = Math.min(size * 0.25, (size * 0.56) / Math.sqrt(N)), l = L * 0.36, f = (n) => n.toFixed(1);
    const branches = [];
    const feuilles = items.map((x, i) => {
      // moins de six notions : un éventail ; au-delà : une couronne régulière (angle d'or)
      const a = N < 6 ? (-160 + (140 * (i + 0.5)) / N) * (Math.PI / 180) : i * 2.39996 + p, q = N < 6 ? size * (0.27 + 0.06 * (i % 2)) : size * 0.31 * Math.sqrt((i + 0.7) / N);
      const bx = cx + Math.cos(a) * q * 1.12, by = (N < 6 ? size * 0.5 : cy) + Math.sin(a) * q;
      const ang = (Math.atan2(by - fy, bx - fx) * 180) / Math.PI + 90;
      if (N <= 24) branches.push(`M${f(fx)} ${f(fy)}Q${f(cx + (bx - cx) * 0.25)} ${f((by + fy) / 2)} ${f(bx)} ${f(by)}`);
      const cls = x.state === 'new' ? 'neuf' : aReprendre(x) ? 'reprendre' : retenue(x.n) ? 'tient' : 'encours';
      const cle = `${graine}:${x.n.id}`, change = neuves ? neuves.has(x.n.id) : vues.has(cle) && vues.get(cle) !== cls; vues.set(cle, cls);
      return `<g transform="translate(${f(bx)} ${f(by)}) rotate(${f(ang)})"><path class="fe fe-${cls}${change ? ' change' : ''}" style="--k:${i}" d="M0 ${f(L * 0.3)}C${f(l * 1.5)} ${f(L * 0.05)} ${f(l * 1.1)} ${f(-L * 0.5)} 0 ${f(-L * 0.7)}C${f(-l * 1.1)} ${f(-L * 0.5)} ${f(-l * 1.5)} ${f(L * 0.05)} 0 ${f(L * 0.3)}Z"/></g>`;
    }).join('');
    const t = size * 0.032, sol = size * 0.96;
    return `<svg class="a-arbre${trace ? ' trace' : ''}" data-arbre="${A.esc(graine)}" viewBox="0 0 ${size} ${size}" width="${size}" height="${size}" ${label ? `role="img" aria-label="${A.esc(label)}"` : 'aria-hidden="true" focusable="false"'}><path class="ar-tronc" d="M${f(cx - t * 2.6)} ${f(sol)}Q${f(cx - t)} ${f(sol - t * 2)} ${f(cx - t * 0.8)} ${f(size * 0.58)}L${f(cx + t * 0.8)} ${f(size * 0.58)}Q${f(cx + t)} ${f(sol - t * 2)} ${f(cx + t * 2.6)} ${f(sol)}Z"/><path class="ar-branches" pathLength="1" d="${branches.join('')}" stroke-width="${f(Math.max(1, size * 0.012))}"/>${feuilles}</svg>`;
  }
  const resume = (list) => {
    const r = list.filter((x) => retenue(x.n)).length, t = list.filter(aReprendre).length;
    return [`${pl(list.length, 'notion')}`, r ? pl(r, 'retenue') : '', t ? `${t} à reprendre` : ''].filter(Boolean);
  };
  const jours = (k) => Math.round((new Date(`${k}T00:00`) - new Date(`${SRS.dayKey()}T00:00`)) / SRS.DAY);
  const examen = (s) => { if (!s.examDate || s.examDate < SRS.dayKey()) return ''; const j = jours(s.examDate); return j ? `Échéance dans ${pl(j, 'jour')}` : 'Échéance aujourd’hui'; };

  // Une seule couleur dans l'interface : le programme se reconnaît à son nom, à son icône et à son arbre.
  // (la couleur choisie autrefois reste dans les données de l'apprenant)
  const teinte = () => 'var(--a-foret)';
  const pc = () => '';
  const icone = (s) => `<span class="a-ico" aria-hidden="true">${A.ic(s.icon || 'plant', true)}</span>`;

  /* ---------- Barre latérale (ordinateur) ---------- */
  const ESPACES = [['home', '#/', 'sun-horizon', 'Aujourd’hui'], ['courses', '#/cours', 'books', 'Mon programme'], ['progress', '#/progression', 'chart-line-up', 'Mes progrès']];
  const VERS = { explorer: 'courses', studio: 'courses', pratiquer: 'home', connaissance: 'progress', compagnon: 'compagnon' };
  function cote(actif, sid) {
    const box = document.getElementById('spNav'); if (!box || !A) return;
    const a = VERS[actif] || actif;
    const subs = A.state().subjects.slice().sort((x, y) => (y.updatedAt || 0) - (x.updatedAt || 0));
    const lien = ([k, h, i, l]) => `<a href="${h}" data-sp="${k}" title="${l}" ${k === a && !sid ? 'aria-current="page"' : ''}>${A.ic(i, k === a)}<span>${l}</span>${k === 'home' ? '<b class="due-count num" hidden></b>' : ''}</a>`;
    box.innerHTML = `<nav class="sp-nav a-nav" aria-label="Espaces Arbor">${ESPACES.map(lien).join('')}${lien(['compagnon', '#/compagnon', 'magnifying-glass', 'Chercher dans mes cours'])}</nav>
      ${subs.length ? `<nav class="a-progs" aria-labelledby="aProgsT"><h2 id="aProgsT">Programmes</h2>${subs.slice(0, 12).map((s) => `<a href="${A.link(s.id, s.root.id)}" title="${A.esc(s.title)}" ${pc(s)} ${s.id === sid ? 'aria-current="page"' : ''}>${icone(s)}<span>${A.esc(s.title)}</span></a>`).join('')}${subs.length > 12 ? `<a href="#/cours"><span>Voir les ${subs.length} programmes</span></a>` : ''}</nav>` : ''}`;
  }

  /* ---------- Barre du haut (téléphone et tablette) ----------
     Trois espaces racines : grand titre dans la page. Partout ailleurs : un retour vers le niveau au-dessus.
     Le titre passe dans la barre quand celui de la page a défilé. */
  const AUJ = ['#/', 'Aujourd’hui'], PROG = ['#/cours', 'Mon programme'], PRO = ['#/progression', 'Mes progrès'];
  const DESSUS = { study: AUJ, method: AUJ, billing: AUJ, share: AUJ, trophies: PRO, mesure: PRO, explorer: PROG, studio: PROG, pratiquer: AUJ, compagnon: AUJ, connaissance: PRO };
  let veille = null;
  function dessus(v) {
    if (v.name !== 'subject') return DESSUS[v.name === 'space' ? v.sp : v.name] || null;
    const s = A.state().subjects.find((x) => x.id === v.sid), r = s && A.find(s.root, v.nid);
    return r && r.parent ? [A.link(s.id, r.parent.id), r.parent.title] : PROG;
  }
  function barre(v) {
    const tb = document.querySelector('.topbar'), app = document.getElementById('app'), h = document.documentElement; if (!tb || !A) return;
    let ret = tb.querySelector('.a-retour');
    if (!ret) {
      tb.querySelector('.brand').insertAdjacentHTML('afterend', `<a class="icon-btn a-retour" href="#/">${A.ic('caret-left')}</a><span class="a-barre-t" aria-hidden="true"></span>`);
      tb.querySelector('#settingsBtn').insertAdjacentHTML('beforebegin', `<a class="icon-btn a-cherche" href="#/compagnon" aria-label="Chercher dans mes cours">${A.ic('magnifying-glass')}</a>`);
      ret = tb.querySelector('.a-retour');
      tb.querySelector('#settingsBtn').insertAdjacentHTML('beforebegin', `<button type="button" class="icon-btn a-aide-b" aria-label="Aide sur cet écran" title="Aide sur cet écran">${A.ic('question')}</button>`);
      document.addEventListener('click', (e) => { if (e.target.closest('.a-aide-b')) aide(); });
    }
    ecran = v.name === 'space' ? v.sp : v.name;
    const up = dessus(v), seul = v.name === 'home' && !A.state().subjects.length;
    ret.hidden = !up; if (up) { ret.href = up[0]; ret.setAttribute('aria-label', `Retour : ${up[1]}`); }
    h.classList.toggle('barre-racine', !up && !seul); h.classList.toggle('barre-marque', seul); h.classList.remove('barre-titre');
    const t = [...app.querySelectorAll('.a-date b, h1, textarea.title-input')].find((e) => e.getClientRects().length && !e.closest('.tree-pane') && !e.classList.contains('sr-only'));
    // carte et révision d'un programme : pas de titre dans la page, il reste donc dans la barre
    const s = v.name === 'subject' && A.state().subjects.find((x) => x.id === v.id);
    tb.querySelector('.a-barre-t').textContent = t ? (t.value || t.textContent).trim() : s ? s.title : '';
    if (!t && s) h.classList.add('barre-titre');
    if (veille) veille.disconnect();
    if (!t || !window.IntersectionObserver) return;
    veille = new IntersectionObserver(([e]) => h.classList.toggle('barre-titre', !e.isIntersecting && e.boundingClientRect.top < 60), { rootMargin: '-52px 0px 0px 0px' });
    veille.observe(t);
  }

  /* ---------- L'aide : à quoi sert cet écran, et ce qu'on peut y faire ---------- */
  const AIDE = {
    home: ['Aujourd’hui', 'La carte verte te donne la prochaine chose utile à faire. Commence toujours par là.', ['Le bouton blanc lance ta leçon ou ta révision', 'L’arbre montre ton programme : une feuille par notion', 'En dessous, tu peux commencer un autre sujet']],
    courses: ['Mon programme', 'Tous tes sujets sont ici. Un programme est un sujet découpé en notions.', ['Touche un programme pour voir son sommaire', '« Ensuite » mène à la prochaine notion', 'Le bouton + commence un nouveau sujet']],
    subject: ['Le programme et ses notions', 'Choisis une notion pour la lire, l’apprendre ou la réviser.', ['Fiche : le cours', 'Carte : comment les notions sont liées', 'Révision : te tester de mémoire']],
    progress: ['Mes progrès', 'Ce que tu sais, d’après tes réponses. Ouvrir une page ne compte pas.', ['Comprise : deux réponses justes sans aide', 'Appliquée : un exercice réussi', 'Retenue : deux rappels justes à 7 jours d’écart ou plus']],
    explorer: ['Nouveau sujet', 'Écris un sujet ou une question. Arbor cherche une source ouverte et prépare le cours.', ['Ton niveau adapte les explications', 'Tu peux aussi importer un PDF']],
    studio: ['Créer un parcours', 'Pour construire toi-même : à partir d’un plan, d’un document ou de ce que tu sais.', ['Chaque ligne d’un plan devient une notion', 'Tu peux tout modifier ensuite']],
    pratiquer: ['S’entraîner', 'Pour t’exercer quand tu veux, en plus des révisions du jour.', ['Les notions fragiles passent en premier', 'Tes réponses font avancer ton arbre']],
    connaissance: ['Mon arbre', 'Ton programme vu d’un coup d’œil : une branche par chapitre, une feuille par notion.', ['Touche une feuille pour ouvrir la notion', 'La couleur dit où tu en es']],
    compagnon: ['Chercher dans mes cours', 'Pose une question : Arbor cherche la réponse dans tes cours et cite le passage.', ['S’il ne trouve rien, il le dit']],
    study: ['La révision', 'Cherche la réponse de mémoire, puis affiche-la et dis si tu la savais.', ['Sois honnête : Arbor choisit la prochaine date d’après ta réponse', 'Se tromper aide aussi à retenir']],
  };
  const ETAPES = [['Apprends', 'une leçon courte, avec une explication puis des questions'], ['Révise', 'quand Arbor te le propose, juste avant d’oublier'], ['Retiens', 'ton arbre se remplit avec tes bonnes réponses']];
  let ecran = 'home';
  function aide() {
    const [t, p, xs] = AIDE[ecran] || AIDE.home;
    A.openModal(`<div class="a-aide"><h2 id="modalTitle">${t}</h2><p>${p}</p><ul>${xs.map((x) => `<li>${x}</li>`).join('')}</ul>
      <h3>Comment fonctionne Arbor</h3><ol>${ETAPES.map(([a, b]) => `<li><b>${a}</b><span>${b.charAt(0).toUpperCase() + b.slice(1)}</span></li>`).join('')}</ol></div>`);
  }


  /* ---------- Aujourd'hui ---------- */
  const toutes = () => A.state().subjects.flatMap((s) => Mastery.notions(s));
  const etapes = () => { const ns = toutes(); return [ns.some((x) => x.state !== 'new'), ns.some((x) => x.n.srs && x.n.srs.last != null), ns.some((x) => retenue(x.n))]; };
  const debut = () => !etapes()[0] && !etapes()[1];
  // Premiers jours : les trois étapes, cochées d'après ce qui a vraiment été fait ; disparaît après la première révision
  function guide() {
    const e = etapes(); if (e[0] && e[1]) return '';
    const ici = e.indexOf(false);
    return `<section class="a-guide" aria-labelledby="aGuideT"><h2 id="aGuideT">Comment ça marche</h2><ol>${ETAPES.map(([t, p], i) => `<li class="${e[i] ? 'fait' : i === ici ? 'ici' : ''}"><i aria-hidden="true">${e[i] ? A.ic('check') : i + 1}</i><b>${t}${e[i] ? '<span class="sr-only"> (fait)</span>' : ''}</b><span>${p.charAt(0).toUpperCase() + p.slice(1)}</span></li>`).join('')}</ol></section>`;
  }
  function action(f) {
    const { esc, ic, link } = A, ov = f.ov, plan = f.plan;
    const all = plan.sum.all;
    const min = Math.max(2, Math.round((ov.due + Math.min(8, plan.fragile.length) + ov.newToday) * 0.4));
    const duree = (m) => `Environ ${pl(m, 'minute')}.`;
    const court = ov.due + ov.newToday > 5 ? `<button class="btn ghost" data-act="quick-start">Seulement 5 cartes</button>` : '';
    const noms = (xs) => { const n = xs.slice(0, 3).map((x) => esc(x.n.title)); return xs.length > 3 ? `${n.join(', ')} et ${pl(xs.length - 3, 'autre')}` : liste(n); };
    if (f.kind === 'review') {
      const dues = all.filter((x) => x.n.srs && x.n.srs.last != null && SRS.isDue(x.n.srs));
      const par = plan.sum.per.slice().sort((a, b) => b.list.filter(aReprendre).length - a.list.filter(aReprendre).length)[0];
      return { s: par.s, titre: `${pl(ov.due, 'révision')} à faire aujourd’hui`, texte: `${dues.length ? `${noms(dues)}. ` : ''}${duree(min)}`, b: `<button class="btn big" data-act="session-start">Commencer la révision</button>${court}` };
    }
    if (f.kind === 'struggle') return { s: f.s, titre: esc(f.n.title), texte: `Tu l’as manquée plusieurs fois. Pousse te propose une autre explication, un exemple et un exercice ciblé.`, b: `<a class="btn big" href="${link(f.s.id, f.n.id)}">Reprendre avec Pousse</a><button class="btn ghost" data-act="session-start">Ma révision du jour</button>` };
    if (f.kind === 'lesson') return { s: f.s, titre: debut() ? 'Ta première leçon' : `Leçon : ${esc(f.n.title)}`, texte: `${debut() ? `« ${esc(f.n.title)} », dans ${esc(f.s.title)}. ` : `Dans ${esc(f.s.title)}. `}Une explication, puis quelques questions. ${duree(Math.max(2, Lesson.minutes(f.n)))}`, b: `<button class="btn big" data-act="lesson-next">Commencer la leçon</button>` };
    if (f.kind === 'continue') return { s: A.state().subjects[0], titre: 'Continuer ta session', texte: `${liste(plan.steps.map((x) => esc(x.label)))}. ${duree(min)}`, b: `<button class="btn big" data-act="session-start">Continuer</button>${court}` };
    if (f.kind === 'resume') return { s: f.s, titre: esc(f.n.title), texte: `Là où tu t’étais arrêté dans ${esc(f.s.title)}.`, b: `<a class="btn big" href="${link(f.s.id, f.n.id)}">Reprendre</a>` };
    const seul = A.state().subjects[0];
    let t = Infinity; all.forEach((x) => { if (x.n.srs && x.n.srs.due > Date.now()) t = Math.min(t, x.n.srs.due); });
    const quand = t === Infinity ? '' : `Prochaine révision ${new Intl.RelativeTimeFormat('fr-FR', { numeric: 'auto' }).format(Math.max(1, Math.round((t - Date.now()) / SRS.DAY)), 'day')}. `;
    return { s: seul, titre: 'Tout est à jour', texte: `${quand}Tu peux avancer dans un programme ou en commencer un autre.`, b: `<a class="btn big" href="#/cours">Ouvrir mon programme</a>` };
  }
  function suites(f) {
    const { esc, link } = A, out = [], st = A.state(), p = f.plan;
    const l = (href, t, s, act, sub, i) => { const x = `<i class="a-ico" ${pc(sub)} aria-hidden="true">${A.ic(i, true)}</i><b>${t}</b><span>${s}</span>`; return act ? `<button type="button" data-act="${act}">${x}</button>` : `<a href="${href}">${x}</a>`; };
    const lv = st.lastVisit && st.subjects.find((s) => s.id === st.lastVisit.sid), n = lv && A.find(lv.root, st.lastVisit.nid);
    if (n && f.kind !== 'resume' && Date.now() - st.lastVisit.at < 14 * SRS.DAY) out.push(l(link(lv.id, n.node.id), esc(n.node.title), 'Reprendre là où tu t’étais arrêté', '', lv, 'clock-counter-clockwise'));
    if (p.lesson && f.kind !== 'lesson') out.push(l('', esc(p.lesson.n.title), `${p.lesson.late ? 'Leçon en retard' : 'Prochaine leçon'}, ${esc(p.lesson.s.title)}`, 'lesson-next', p.lesson.s, 'graduation-cap'));
    const fr = p.fragile.find((x) => x.n !== f.n);
    if (fr) out.push(l(link(fr.s.id, fr.n.id), esc(fr.n.title), `À consolider. ${esc(Mastery.reasonOf(fr.n, 'fragile'))}`, '', fr.s, 'first-aid'));
    const ex = st.subjects.filter(examen).sort((a, b) => a.examDate.localeCompare(b.examDate))[0];
    if (ex) { const ns = Mastery.notions(ex); out.push(l(link(ex.id, ex.root.id), esc(ex.title), `${examen(ex)}, ${ns.filter((x) => x.state === 'new').length} notions à découvrir`, '', ex, 'calendar')); }
    return out.slice(0, 3);
  }
  // Les autres façons de commencer (js/onboarding.js) : mêmes actions qu'avant, en liens discrets
  const portes = () => `<div class="a-portes"><button type="button" data-act="import-pdf">${A.ic('file-arrow-up')}Importer un PDF</button>${(window.Onboarding && Onboarding.ENTRIES || []).filter(([k]) => k !== 'importer').map(([k, i, t, s]) => `<button type="button" data-act="door" data-entry="${k}" title="${A.esc(s)}">${A.ic(i)}${{ parler: 'Dicter ce que je sais', scanner: 'Photographier une page', discuter: 'En discuter avec Pousse', tester: 'Me tester d’abord' }[k] || t}</button>`).join('')}</div>`;
  const demander = () => `<form novalidate class="a-demande" role="search"><label for="aQ">Que veux-tu apprendre ?</label><div><input class="input" id="aQ" name="q" maxlength="200" autocomplete="off" placeholder="Un sujet, une question ou un objectif…" /><button class="btn" type="submit"><span>Commencer</span>${A.ic('arrow-right')}</button></div><p class="a-etat-d" role="status"></p></form>`;
  function brancherDemande(app) {
    const f = app.querySelector('.a-demande'); if (!f) return;
    // un sujet, une validation : le cours se prépare tout de suite. Sans source trouvée, on propose les autres chemins.
    const dire = (t) => { f.querySelector('.a-etat-d').textContent = t; };
    f.addEventListener('submit', async (e) => {
      e.preventDefault(); const v = f.elements.q.value.trim(), b = f.querySelector('.btn');
      if (v.length < 2) { dire('Écris d’abord un sujet.'); f.elements.q.focus(); return; }
      if (b.disabled) return;
      b.disabled = true; f.classList.add('cherche'); dire('Recherche d’une source fiable…');
      let s = null, pb = 'Aucune source ouverte trouvée pour ce sujet.';
      try { s = await A.courseFromTopic(v, dire); } catch (x) { pb = x.message || 'Le cours n’a pas pu être préparé.'; }
      b.disabled = false; f.classList.remove('cherche');
      if (s) { if (f.isConnected) A.go(A.link(s.id, s.root.id)); return; }
      f.querySelector('.a-etat-d').innerHTML = `${A.esc(pb)} Essaie d’autres mots, importe un PDF ou <a href="#/explorer/${encodeURIComponent(v)}">crée le programme sans source</a>.`;
    });
  }
  let trace = true; // l'arbre ne pousse qu'une fois par ouverture de l'application
  function jour(app, f) {
    const { esc, ic } = A, st = A.state(), x = action(f), ns = Mastery.notions(x.s), suite = suites(f);
    const td = SRS.today(st.stats), serie = SRS.streak(st.stats), rep = ns.filter(aReprendre).length;
    const nl = (window.Mastery.counts(ns).new);
    app.innerHTML = `<section class="home a-page a-jour" data-focus="${f.kind}">
      <p class="a-date"><span>${new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date())}</span><b>Aujourd’hui</b></p>
      <div class="a-action" ${pc(x.s)} aria-labelledby="todayTitle">
        <div class="a-action-t"><h1 id="todayTitle">${x.titre}</h1><p>${x.texte}</p><div class="row-btns">${x.b}</div></div>
        <figure><a href="${A.link(x.s.id, x.s.root.id)}">${arbre(ns, { size: 300, graine: x.s.id, trace, label: `${x.s.title} : ${resume(ns).join(', ')}` })}</a>
          <figcaption><b>${esc(x.s.title)}</b> Une feuille par notion${nl ? ' ; vide, elle reste à découvrir' : ''}.${rep ? ' <span class="k-rep">Contour rouge : à revoir.</span>' : ''}</figcaption></figure>
      </div>
      ${guide()}
      <div class="a-deux">
        <section aria-labelledby="aSuiteT"><h2 id="aSuiteT">${suite.length ? 'Ensuite' : 'À ton rythme'}</h2>
          ${suite.length ? `<ul class="a-liste">${suite.map((h) => `<li>${h}</li>`).join('')}</ul>` : ''}
          <p class="a-liens"><a href="#/pratiquer">S’entraîner librement</a><button type="button" data-act="plan-edit">${st.settings.plan ? `Mon plan : ${esc(st.settings.plan.time || st.settings.plan.cue)}` : 'Planifier mes révisions'}</button></p>
        </section>
        <section class="a-autre" aria-label="Commencer un autre sujet">${demander()}${portes()}</section>
      </div>
      <p class="a-bas">${td.reviews ? `${pl(td.reviews, 'carte révisée', 'cartes révisées')} aujourd’hui, sur ${st.settings.dailyGoal} prévues.` : `Objectif du jour : ${pl(st.settings.dailyGoal, 'carte')}.`}${serie > 1 ? ` ${serie} jours de suite.` : ''} <a href="#/methode">Pourquoi cette méthode</a></p>
    </section>`;
    trace = false;
    brancherDemande(app);
  }

  /* Premier écran sans aucun sujet */
  function vide(app) {
    app.innerHTML = `<section class="home a-page a-vide"><div class="empty-state"><h1>Que veux-tu apprendre ?</h1>
      <p>Donne un sujet ou un cours. Arbor le découpe en notions, te les explique, te fait pratiquer, puis y revient avant que tu les oublies.</p>
      ${demander().replace('<label for="aQ">', '<label class="sr-only" for="aQ">')}${portes()}
      <p class="a-liens"><button type="button" data-act="new-subject">Créer un programme à la main</button><a href="#/apprendre/demo">Essayer une leçon</a></p></div></section>`;
    brancherDemande(app);
  }

  /* ---------- Mon programme ---------- */
  function programmes(app) {
    const { esc, ic, link } = A;
    const subs = A.state().subjects.slice().sort((a, b) => b.updatedAt - a.updatedAt);
    app.innerHTML = `<section class="home a-page courses-page">
      <header class="page-head"><h1>Mon programme</h1><div class="row-btns"><button type="button" class="btn ghost a-aide-b">${ic('question')}<span>Aide</span></button><button class="btn ghost" data-act="import-pdf">${ic('file-arrow-up')}<span>Importer un PDF</span></button><button class="btn" data-act="new-subject">${ic('plus')}<span>Nouveau programme</span></button></div></header>
      <ul class="a-programmes">${subs.map((s) => {
        const ns = Mastery.notions(s), suite = A.nextStep(s.root), e = examen(s);
        return `<li data-open="${s.id}" ${pc(s)}>${arbre(ns, { size: 112, graine: s.id })}
          <div><h2><a href="${link(s.id, s.root.id)}">${esc(s.title)}</a></h2>
          <p>${[...resume(ns), e].filter(Boolean).join(' · ')}</p>
          ${suite ? `<p class="a-suite"><span>Ensuite :</span> <a href="${link(s.id, suite.id)}">${esc(suite.title)}</a></p>` : '<p class="a-suite">Toutes les notions ont été travaillées.</p>'}</div>
          <button class="icon-btn" data-act="edit-subject" data-id="${s.id}" aria-label="Modifier « ${esc(s.title)} »">${ic('pencil-simple')}</button></li>`;
      }).join('')}</ul>
      <section class="a-outils" aria-labelledby="aOutT"><h2 id="aOutT">Construire et découvrir</h2>
        <ul class="a-liste"><li><a href="#/studio"><i class="a-ico" aria-hidden="true">${ic('tree-structure', true)}</i><b>Créer un parcours</b><span>Depuis un plan, un document ou ce que tu sais déjà</span></a></li>
        <li><a class="learn-demo-link" href="#/apprendre/demo"><i class="a-ico" aria-hidden="true">${ic('play-circle', true)}</i><b>Essayer une leçon</b><span>Le levier, de l’exemple à l’exercice. Rien n’est enregistré</span></a></li>
        <li><a href="#/explorer"><i class="a-ico" aria-hidden="true">${ic('compass', true)}</i><b>Partir d’une question</b><span>Arbor cherche une source ouverte et la cite</span></a></li></ul></section>
    </section>`;
  }

  /* Le sommaire d'un programme ou d'un chapitre : chapitres, notions, état en toutes lettres */
  function sommaire(s, node) {
    const { esc, link } = A, par = new Map(Mastery.notions(s).map((x) => [x.n.id, x]));
    const feuille = (n) => { const x = par.get(n.id); return `<li><a class="sub-card" data-id="${n.id}" href="${link(s.id, n.id)}"><span>${esc(n.title)}</span><small class="${x && aReprendre(x) ? 'k-rep' : ''}">${x ? etat(x) : ''}</small></a></li>`; };
    const plate = (n) => (n.children.length ? n.children.flatMap(plate) : [n]);
    const groupes = []; let seules = [];
    node.children.forEach((c) => { if (c.children.length) { if (seules.length) { groupes.push([null, seules]); seules = []; } groupes.push([c, plate(c)]); } else seules.push(c); });
    if (seules.length) groupes.push([null, seules]);
    return groupes.map(([c, ns]) => `<section class="a-chap">${c ? `<h3><a class="sub-card" data-id="${c.id}" href="${link(s.id, c.id)}">${esc(c.title)}</a></h3>` : ''}<ul>${ns.map(feuille).join('')}</ul></section>`).join('');
  }

  /* Réordonne la fiche rendue par app.js : l'essentiel d'abord, le reste sous un pli. Les éléments et leurs actions sont les mêmes. */
  const plis = {};
  function fiche(pane, s, node, isRoot, edition) {
    const art = pane.querySelector('.fiche'); if (!art) return;
    const secs = [...art.querySelectorAll(':scope > .sec')];
    const par = (t) => secs.find((x) => { const h = x.querySelector('h2'); return h && h.textContent.trim().startsWith(t); });
    const pts = par('Points clés'), notes = par('Notes'), exos = par('Exercices'), sous = par('Sous-parties'), foot = art.querySelector('.fiche-foot');
    const pli = (cle, titre, els, ouvert) => {
      els = els.filter(Boolean); if (!els.length) return null;
      const d = document.createElement('details'), k = `${node.id}:${cle}`; d.className = 'a-pli'; d.open = k in plis ? plis[k] : ouvert;
      d.innerHTML = `<summary>${titre}</summary>`; els.forEach((e) => d.appendChild(e));
      d.addEventListener('toggle', () => { plis[k] = d.open; }); return d;
    };
    if (pts) pts.querySelector('h2').textContent = 'À retenir';
    if (node.children.length) {
      const tete = art.querySelector('.fiche-head'), ns = Mastery.notions(s), sous1 = isRoot ? ns : ns.filter((x) => A.find(node, x.n.id));
      const r = tete.querySelector('.ring'); if (r) r.remove();
      tete.insertAdjacentHTML('beforeend', arbre(sous1, { size: 96, graine: s.id }));
      tete.insertAdjacentHTML('afterend', `<p class="a-meta">${[...resume(sous1), isRoot ? examen(s) : ''].filter(Boolean).join(' · ')}</p>`);
      const g = sous && sous.querySelector('.sub-grid');
      if (g) { g.outerHTML = `<div class="a-sommaire">${sommaire(s, node)}</div>`; sous.querySelector('h2').textContent = isRoot ? 'Sommaire' : 'Notions'; sous.classList.add('a-som'); }
      const cours = art.querySelector(':scope > .sec.course, :scope > .sec.write-course');
      if (sous) (cours || foot).before(sous);
      const plein = node.keyPoints.length || node.notes.trim() || (node.exercises || []).length;
      const d = pli('fiche', 'Notes, points clés et exercices', [pts, notes, exos], !!plein || edition); if (d) foot.before(d);
    } else {
      const talk = art.querySelector('.practice-card');
      if (talk) { talk.querySelector('b').textContent = 'Travailler avec Pousse'; talk.querySelector('small').textContent = 'Il explique à partir de ton cours et cite ses sources.';
        const noms = { socratique: 'M’expliquer', enseigne: 'L’expliquer à Pousse', situation: 'Un cas concret' };
        talk.querySelectorAll('[data-mode]').forEach((b) => { b.textContent = noms[b.dataset.mode] || b.textContent; b.classList.add('ghost'); }); }
      const suite = art.querySelector('.next-step'), mem = art.querySelector('.memory'), raison = art.querySelector('.mem-reason');
      if (raison && suite) suite.before(raison);
      if (notes && talk) notes.after(talk);
      if (mem) { const l = art.querySelector('.leech'); const d = pli('memoire', 'Mémoire', [mem], false); if (l) (talk || notes).before(l); if (exos) exos.before(d); else foot.before(d); }
      const d2 = pli('exos', `Exercices${(node.exercises || []).length ? ` (${node.exercises.length})` : ''}`, [exos], !!(node.exercises || []).length); if (d2) foot.before(d2);
      const d3 = pli('sous', 'Découper en sous-parties', [sous], false); if (d3) foot.before(d3);
    }
  }

  /* ---------- Mes progrès ---------- */
  // Trois anneaux : comprises (dehors), appliquées, retenues (au cœur)
  const anneaux = (compte, N) => `<svg class="a-anneaux" viewBox="0 0 132 132" aria-hidden="true" focusable="false">${compte.map((c, i) => { const r = 58 - i * 16; return `<g data-fait="${c.k}"><circle cx="66" cy="66" r="${r}"/>${c.n ? `<circle class="p" cx="66" cy="66" r="${r}" pathLength="100" stroke-dasharray="${((c.n / N) * 100).toFixed(1)} 100" transform="rotate(-90 66 66)"/>` : ''}</g>`; }).join('')}</svg>`;
  function progres(app, outils) {
    const { esc, ic, link } = A, st = A.state(), sum = Mastery.summary(st), all = sum.all, N = all.length;
    const compte = FAITS.map(([k, l, def, f]) => ({ k, l, def, n: all.filter((x) => f(x.n)).length }));
    const faibles = all.filter(aReprendre).sort((a, b) => SRS.retrievability(a.n.srs) - SRS.retrievability(b.n.srs));
    const fc = Mastery.forecast(st, 7), max = Math.max(1, ...fc.map((d) => d.n)), wd = new Intl.DateTimeFormat('fr-FR', { weekday: 'long' });
    const cal = (st.stats.calib && st.stats.calib.sure) || [0, 0], lvl = Trophies.levelOf(st.xp), rang = Trophies.RANKS[Trophies.rankOf(lvl.lvl)];
    const ses = (st.stats.sessions || []).slice(0, 5), dj = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short' });
    const nm = window.Mesure ? Mesure.dues(all.map((x) => x.n)).length : 0;
    app.innerHTML = `<section class="home a-page progress-page">
      <header class="page-head"><h1>Mes progrès</h1></header>
      ${compte.every((c) => !c.n) ? `<div class="a-debut"><p>Ton arbre est encore à remplir. Fais une première leçon : tes bonnes réponses apparaîtront ici.</p><a class="btn" href="#/">Commencer</a></div>` : ''}
      <div class="a-bilan">${anneaux(compte, N)}<dl class="a-faits">${compte.map((c) => `<div data-fait="${c.k}"><dt>${c.l}${c.n > 1 ? 's' : ''}</dt><dd><b class="num">${c.n}</b> sur ${N}</dd><dd class="a-part" aria-hidden="true"><i style="--p:${N ? c.n / N : 0}"></i></dd><dd class="a-def">${c.def.charAt(0).toUpperCase() + c.def.slice(1)}</dd></div>`).join('')}</dl></div>
      <section aria-labelledby="aRepT"><header class="a-tete"><h2 id="aRepT">À reprendre</h2>${faibles.length ? '<button class="btn" data-act="session-start">Réviser maintenant</button>' : ''}</header>
        ${faibles.length ? `<ul class="a-liste">${faibles.slice(0, 6).map((x) => `<li><a href="${link(x.s.id, x.n.id)}">${icone(x.s).replace('<span ', `<i ${pc(x.s)} `).replace(/span>$/, 'i>')}<b>${esc(x.n.title)}</b><span>${esc(x.s.title)}. ${esc(Mastery.reasonOf(x.n, x.state))}</span></a></li>`).join('')}</ul>${faibles.length > 6 ? `<p class="a-note">Et ${pl(faibles.length - 6, 'autre notion', 'autres notions')}.</p>` : ''}` : '<p class="a-note">Rien ne faiblit pour l’instant.</p>'}</section>
      <section aria-labelledby="aPrT"><header class="a-tete"><h2 id="aPrT">Notion par notion</h2><a href="#/connaissance">Voir l’arbre</a></header>
        ${sum.per.filter((p) => p.c.total).map((p, i) => `<details class="a-preuves" ${pc(p.s)} ${i === 0 ? 'open' : ''}><summary>${arbre(p.list, { size: 40, graine: p.s.id })}<b>${esc(p.s.title)}</b><span>${[...resume(p.list), examen(p.s)].filter(Boolean).join(' · ')}</span></summary>
          <div class="a-tab"><table><thead><tr><th scope="col">Notion</th>${FAITS.map(([, l]) => `<th scope="col">${l}</th>`).join('')}<th scope="col">État</th></tr></thead><tbody>${p.list.map((x) => `<tr><th scope="row"><a href="${link(x.s.id, x.n.id)}">${esc(x.n.title)}</a><small class="a-etat${aReprendre(x) ? ' k-rep' : ''}" aria-hidden="true">${etat(x)}</small></th>${faits(x.n).map(([k, ok]) => `<td class="${ok ? 'oui' : 'non'}"><i aria-hidden="true"></i><span class="sr-only">${ok ? 'oui' : 'pas encore'}</span></td>`).join('')}<td class="${aReprendre(x) ? 'k-rep' : ''}">${etat(x)}</td></tr>`).join('')}</tbody></table></div></details>`).join('')}</section>
      <section aria-labelledby="aMemT"><header class="a-tete"><h2 id="aMemT">Mémoire</h2><a class="mesure-link" href="#/mesure">${nm ? `${nm > 1 ? `${nm} vérifications` : '1 vérification'} de mémoire à faire` : 'Mesurer ce que j’ai retenu'}</a></header>
        <div class="a-memoire"><div>${outils.memoire}</div>
        <div><h3>Révisions prévues</h3><ol class="a-prevu">${fc.map((d, i) => `<li><span>${i ? wd.format(new Date(`${d.k}T12:00`)) : 'aujourd’hui'}</span><i style="--p:${d.n / max}" aria-hidden="true"></i><b class="num">${d.n}</b></li>`).join('')}</ol>
        ${cal[1] >= 5 ? `<p class="a-note">Quand tu te dis « certain », tu as raison ${Math.round((cal[0] / cal[1]) * 100)} % du temps.</p>` : ''}</div></div></section>
      <section aria-labelledby="aActT"><header class="a-tete"><h2 id="aActT">Activité</h2><a href="#/trophees">${rang.name}, niveau ${lvl.lvl} · ${Trophies.owned(st)} trophées sur ${Trophies.total()}</a></header>
        <p class="a-note">Le temps passé, pas ce que tu sais. Série en cours : ${pl(SRS.streak(st.stats), 'jour')}. Record : ${pl(Math.max(SRS.streak(st.stats), st.stats.bestStreak || 0), 'jour')}.</p>
        <div class="a-memoire"><div>${outils.calendrier}</div><div>${ses.length ? `<ul class="a-ses">${ses.map((x) => `<li><span>${x.kind === 'lesson' ? `Leçon : ${esc(x.title || '')}` : `Révision de ${pl(x.n, 'carte')}`}</span><small class="num">${x.n ? `${Math.round((x.ok / x.n) * 100)} % juste, ` : ''}${dj.format(new Date(x.at))}</small></li>`).join('')}</ul>` : '<p class="a-note">Tes séances apparaîtront ici.</p>'}</div></div></section>
    </section>`;
  }

  /* ---------- Mouvement entre les écrans ----------
     Le même arbre passe d'un écran à l'autre : c'est lui que l'on suit des yeux (accueil ou liste → programme, et retour). */
  const visible = (sid) => [...document.querySelectorAll('#app .a-arbre')].find((e) => e.dataset.arbre === sid && e.getClientRects().length);
  function lier(sid) { const e = sid && visible(sid); if (e) e.style.viewTransitionName = 'arbre'; return e; }
  // profondeur : un écran plus profond arrive de la droite, un retour repart vers la droite, un onglet se fond
  const FOND = { home: 0, courses: 0, progress: 0, learn: 2 };
  function sens(prev, v) {
    const a = FOND[prev.name] ?? 1, b = FOND[v.name] ?? 1;
    return a === b ? 'fondu' : b > a ? 'avance' : 'recule';
  }
  /* L'arbre de fin de leçon : les notions que l'on vient de voir prennent leur feuille */
  function bilan(s, ids) {
    const ns = Mastery.notions(s).map((x) => (ids.has(x.n.id) && x.state === 'new' ? { ...x, state: 'seen' } : x)), n = ns.filter((x) => ids.has(x.n.id)).length;
    return n ? { svg: arbre(ns, { size: 220, graine: s.id, neuves: ids }), n } : null;
  }

  window.V2 = { lier, sens, bilan, teinte, on, use: (o) => { A = o; }, arbre, faits, FAITS, cote, barre, jour, vide, programmes, fiche, progres, ESPACES };
})();
