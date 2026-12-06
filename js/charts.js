/* Arbor 4 · graphiques du tableau de bord sur ordinateur (skill dataviz : forme d'abord, couleur ensuite, palette
   validée par scripts/validate_palette.js, un seul axe, marques fines, légende, étiquettes directes choisies,
   infobulle au survol, vue en tableau pour les lecteurs d'écran).
   Palette validée (fond clair) : mousse #2B8A5B, bleu #2F6FB8, ambre #B07D1E, gris neutre pour « à découvrir ».
   Mousse et ambre sont dans la bande 6–8 de séparation pour la vision des couleurs : la série « prévues » porte donc
   une texture hachurée en plus de sa couleur, et toutes les séries ont une étiquette. */
(function () {
  const C = { fait: '#2B8A5B', prevu: '#B07D1E', encours: '#2F6FB8', gris: '#A3ADA6' };
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const jour = (t) => new Intl.DateTimeFormat('fr-FR', { weekday: 'short', day: 'numeric' }).format(new Date(t));

  /* 1. Révisions : 7 jours faits + 7 jours prévus, même unité (cartes), un seul axe */
  function revisions(state) {
    const passe = SRS.last7(state.stats).map((d) => ({ t: new Date(d.k + 'T12:00').getTime(), n: d.reviews, kind: 'fait' }));
    const futur = Mastery.forecast(state, 8).slice(1).map((d) => ({ t: new Date(d.k + 'T12:00').getTime(), n: d.n, kind: 'prevu' }));
    const data = [...passe, ...futur];
    const max = Math.max(4, ...data.map((d) => d.n)), W = 560, H = 170, padL = 28, padB = 26, padT = 10, bw = 22;
    const step = (W - padL - 8) / data.length, y = (v) => padT + (H - padT - padB) * (1 - v / max);
    const ticks = [0, Math.round(max / 2), max];
    const bars = data.map((d, i) => {
      const x = padL + i * step + (step - bw) / 2, h = Math.max(0, (H - padB) - y(d.n));
      const r = Math.min(4, h); // bout arrondi de 4 px, ancré à la ligne de base
      const path = h ? `M${x},${H - padB} V${H - padB - h + r} Q${x},${H - padB - h} ${x + r},${H - padB - h} H${x + bw - r} Q${x + bw},${H - padB - h} ${x + bw},${H - padB - h + r} V${H - padB} Z` : '';
      const tip = `${jour(d.t)} : ${d.n} carte${d.n > 1 ? 's' : ''} ${d.kind === 'fait' ? 'révisée' + (d.n > 1 ? 's' : '') : 'prévue' + (d.n > 1 ? 's' : '')}`;
      return `<g class="ch-bar" data-tip="${esc(tip)}" tabindex="0" role="img" aria-label="${esc(tip)}"><rect x="${x - (step - bw) / 2}" y="${padT}" width="${step}" height="${H - padT - padB}" fill="transparent"/>
        ${path ? `<path d="${path}" fill="${d.kind === 'fait' ? C.fait : 'url(#hachure)'}" stroke="${d.kind === 'fait' ? 'none' : C.prevu}" stroke-width="${d.kind === 'fait' ? 0 : 1.5}"/>` : ''}
        <text x="${x + bw / 2}" y="${H - 8}" class="ch-x">${esc(new Intl.DateTimeFormat('fr-FR', { weekday: 'narrow' }).format(new Date(d.t)))}</text></g>`;
    }).join('');
    const aujourdhui = padL + 7 * step;
    const total = passe.reduce((a, d) => a + d.n, 0), aVenir = futur.reduce((a, d) => a + d.n, 0);
    return `<figure class="chart card" aria-labelledby="chRevT">
      <figcaption><b id="chRevT">Révisions</b><span class="ch-legend"><i class="sw" style="background:${C.fait}"></i>Faites (${total}) <i class="sw hatch"></i>Prévues (${aVenir})</span></figcaption>
      <svg viewBox="0 0 ${W} ${H}" role="group" aria-label="Révisions faites les 7 derniers jours et prévues les 7 prochains">
        <defs><pattern id="hachure" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="6" height="6" fill="${C.prevu}" fill-opacity=".22"/><line x1="0" y1="0" x2="0" y2="6" stroke="${C.prevu}" stroke-width="2"/></pattern></defs>
        ${ticks.map((v) => `<line x1="${padL}" x2="${W - 4}" y1="${y(v)}" y2="${y(v)}" class="ch-grid"/><text x="${padL - 6}" y="${y(v) + 4}" class="ch-y">${v}</text>`).join('')}
        <line x1="${aujourdhui}" x2="${aujourdhui}" y1="${padT}" y2="${H - padB}" class="ch-now"/><text x="${aujourdhui + 4}" y="${padT + 10}" class="ch-now-l">aujourd’hui</text>
        ${bars}
      </svg>
      <table class="sr-only"><caption>Révisions par jour</caption><tr><th>Jour</th><th>Cartes</th><th>Type</th></tr>${data.map((d) => `<tr><td>${esc(jour(d.t))}</td><td>${d.n}</td><td>${d.kind === 'fait' ? 'faites' : 'prévues'}</td></tr>`).join('')}</table>
    </figure>`;
  }

  /* 2. État des notions : une barre segmentée à 100 %, quatre états, étiquettes directes */
  function notions(state) {
    const all = state.subjects.flatMap((s) => Mastery.notions(s));
    if (!all.length) return '';
    const g = { maitrisees: 0, encours: 0, arevoir: 0, nouvelles: 0 };
    all.forEach((x) => {
      if (['mastered', 'exercised'].includes(x.state)) g.maitrisees++;
      else if (['due', 'fragile'].includes(x.state)) g.arevoir++;
      else if (x.state === 'new') g.nouvelles++;
      else g.encours++;
    });
    const segs = [['maitrisees', 'Maîtrisées', C.fait], ['encours', 'En cours', C.encours], ['arevoir', 'À revoir', C.prevu], ['nouvelles', 'À découvrir', C.gris]].filter(([k]) => g[k]);
    const total = all.length, W = 560, gap = 2;
    let x = 0;
    const rects = segs.map(([k, l, c], i) => {
      const w = Math.max(6, (g[k] / total) * (W - gap * (segs.length - 1)));
      const r = `<g class="ch-bar" data-tip="${esc(`${l} : ${g[k]} notion${g[k] > 1 ? 's' : ''} (${Math.round((g[k] / total) * 100)} %)`)}" tabindex="0" role="img" aria-label="${esc(`${l} : ${g[k]} notion${g[k] > 1 ? 's' : ''}`)}"><rect x="${x}" y="8" width="${w}" height="26" rx="${i === 0 || i === segs.length - 1 ? 6 : 2}" fill="${c}"/></g>`;
      x += w + gap; return r;
    }).join('');
    const memoire = (() => { const c = all.filter((x) => x.n.srs && x.n.srs.last != null); if (!c.length) return null; return Math.round((c.reduce((a, x) => a + SRS.retrievability(x.n.srs), 0) / c.length) * 100); })();
    return `<figure class="chart card" aria-labelledby="chNotT">
      <figcaption><b id="chNotT">Tes notions</b><span class="ch-sub">${total} au total</span></figcaption>
      <svg viewBox="0 0 ${W} 42" role="group" aria-label="Répartition des notions par état">${rects}</svg>
      <ul class="ch-labels">${segs.map(([k, l, c]) => `<li><i class="sw" style="background:${c}"></i><b class="num">${g[k]}</b> ${l.toLowerCase()}</li>`).join('')}</ul>
      ${memoire != null ? `<p class="ch-hero"><b class="num">${memoire} %</b><span>mémoire moyenne estimée aujourd’hui, sur les notions déjà révisées</span></p>` : ''}
    </figure>`;
  }

  /* 3. Une série par jour (Business : réponses de l'équipe sur 14 jours). Une couleur, un axe, infobulles. */
  function jours(counts, { unite = 'réponse', W = 520, H = 120 } = {}) {
    const n = counts.length, max = Math.max(2, ...counts), padL = 20, padB = 18, padT = 6, step = (W - padL) / n, bw = Math.min(12, step * 0.6);
    const y = (v) => padT + (H - padT - padB) * (1 - v / max);
    const t0 = new Date(); t0.setHours(12, 0, 0, 0);
    const bars = counts.map((c, i) => {
      const t = t0.getTime() - (n - 1 - i) * 864e5, x = padL + i * step + (step - bw) / 2, h = (H - padB) - y(c), r = Math.min(3, h);
      const tip = `${jour(t)} : ${c} ${unite}${c > 1 ? 's' : ''}`;
      const path = h > 0 ? `<path d="M${x},${H - padB} V${H - padB - h + r} Q${x},${H - padB - h} ${x + r},${H - padB - h} H${x + bw - r} Q${x + bw},${H - padB - h} ${x + bw},${H - padB - h + r} V${H - padB} Z" fill="${C.fait}"/>` : '';
      return `<g class="ch-bar" data-tip="${esc(tip)}" tabindex="0" role="img" aria-label="${esc(tip)}"><rect x="${padL + i * step}" y="${padT}" width="${step}" height="${H - padT - padB}" fill="transparent"/>${path}${i % 2 === 1 || i === n - 1 ? `<text x="${x + bw / 2}" y="${H - 4}" class="ch-x">${esc(new Intl.DateTimeFormat('fr-FR', { day: 'numeric' }).format(new Date(t)))}</text>` : ''}</g>`;
    }).join('');
    return `<svg class="ch-days" viewBox="0 0 ${W} ${H}" role="group" aria-label="${esc(`${unite}s par jour sur ${n} jours : ${counts.join(', ')}`)}">
      ${[0, max].map((v) => `<line x1="${padL}" x2="${W}" y1="${y(v)}" y2="${y(v)}" class="ch-grid"/><text x="${padL - 5}" y="${y(v) + 3}" class="ch-y">${v}</text>`).join('')}${bars}</svg>`;
  }

  function home(state) {
    if (!window.SRS || !window.Mastery) return '';
    return `<section class="charts" aria-label="Ton tableau de bord">${revisions(state)}${notions(state)}</section>`;
  }

  /* Infobulle commune : au survol ou au focus d'une marque */
  let tipEl = null;
  function montrer(el) {
    if (!tipEl) { tipEl = document.createElement('div'); tipEl.className = 'ch-tip'; tipEl.setAttribute('role', 'status'); document.body.appendChild(tipEl); }
    tipEl.textContent = el.dataset.tip;
    const r = el.getBoundingClientRect();
    tipEl.style.left = `${Math.min(window.innerWidth - 220, Math.max(8, r.left + r.width / 2 - 100))}px`;
    tipEl.style.top = `${r.top + window.scrollY - 40}px`;
    tipEl.hidden = false;
  }
  const cacher = () => { if (tipEl) tipEl.hidden = true; };
  ['pointerover', 'focusin'].forEach((ev) => document.addEventListener(ev, (e) => { const el = e.target.closest && e.target.closest('[data-tip]'); if (el) montrer(el); }));
  ['pointerout', 'focusout'].forEach((ev) => document.addEventListener(ev, (e) => { if (e.target.closest && e.target.closest('[data-tip]')) cacher(); }));

  window.Charts = { home, revisions, notions, jours, COULEURS: C };
})();
