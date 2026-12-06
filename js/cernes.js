/* Arbor · cernes de maîtrise et pile de matières (directions v2, mobile d'abord).
   Visualisations propres à Arbor, tirées des vraies données (js/mastery.js), jamais inventées :
   - Cernes : un cerne par notion, du cœur vers l'écorce dans l'ordre des états (maîtrisée au cœur, à découvrir dehors).
     L'épaisseur dit la solidité : maîtrisée ou exercée = épais et plein ; mémorisée, appliquée, en cours = moyen ;
     à réviser, fragile = fin ; découverte = fin et pâle ; à découvrir = pointillé. Une légère ondulation, propre à
     chaque matière, rend le bois vivant ; elle ne porte aucune information.
   - Pile : les matières empilées comme des cartes (façon portefeuille), la plus urgente devant. Chaque carte est un lien.
   Fonctions pures (aucun état, aucun DOM) : Cernes.svg(list, opts) et Cernes.stack(per, link, esc). */
(function () {
  const W = { mastered: 3.2, exercised: 3, memorized: 2.2, applied: 2.2, learning: 1.8, due: 1.2, fragile: 1.2, seen: 1, new: 0.9 };
  const RANK = ['mastered', 'exercised', 'memorized', 'applied', 'learning', 'due', 'fragile', 'seen', 'new'];
  const hash = (s) => { let h = 7; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0; return h; };

  /* list : [{ n, state }] d'une matière. Renvoie un <svg> carré, décoratif si opts.label est absent. */
  function svg(list, opts = {}) {
    const size = opts.size || 72, c = size / 2, seed = hash(opts.seed || 'arbor');
    const items = list.slice().sort((a, b) => RANK.indexOf(a.state) - RANK.indexOf(b.state));
    const n = items.length, maxR = c - 2;
    const gap = n ? Math.max(1.6, Math.min(4.2, (maxR - 4) / n)) : 0;
    let r = 3.5, out = `<circle cx="${c}" cy="${c}" r="2.6" fill="var(--wood-core, #B98A55)"/>`;
    items.slice(0, Math.floor((maxR - 4) / 1.6)).forEach((x, i) => {
      r += gap;
      const w = Math.min(gap * 0.9, W[x.state] || 1), ph = ((seed >> (i % 16)) & 15) / 2.5;
      let d = '';
      for (let t = 0; t <= 40; t++) { const a = (t / 40) * Math.PI * 2, rr = r + Math.sin(a * 3 + ph) * Math.min(0.9, gap * 0.25);
        d += `${t ? 'L' : 'M'}${(c + Math.cos(a) * rr).toFixed(1)} ${(c + Math.sin(a) * rr).toFixed(1)}`; }
      const dash = x.state === 'new' ? ' stroke-dasharray="1.5 2.2"' : '';
      const op = x.state === 'seen' || x.state === 'new' ? 0.55 : 1;
      out += `<path d="${d}Z" fill="none" stroke="var(--st-${x.state})" stroke-width="${w.toFixed(2)}" stroke-opacity="${op}"${dash}/>`;
    });
    const label = opts.label ? ` role="img" aria-label="${opts.label}"` : ' aria-hidden="true" focusable="false"';
    return `<svg class="cernes" viewBox="0 0 ${size} ${size}" width="${size}" height="${size}"${label}>${out}</svg>`;
  }

  /* Phrase lue par les lecteurs d'écran, et affichée sous chaque cerne */
  function caption(c) {
    const solid = (c.mastered || 0) + (c.exercised || 0);
    const todo = (c.due || 0) + (c.fragile || 0);
    return `${solid} maîtrisée${solid > 1 ? 's' : ''} sur ${c.total}${todo ? `, ${todo} à revoir` : ''}`;
  }

  /* per : Mastery.summary(state).per ; link(sid, nid) ; esc(texte). La plus urgente devant (dernière de la pile). */
  function stack(per, link, esc) {
    const rows = per.filter((p) => p.c.total).map((p) => ({ ...p, todo: (p.c.due || 0) + (p.c.fragile || 0) }))
      .sort((a, b) => a.todo - b.todo || a.s.title.localeCompare(b.s.title)).slice(-5);
    if (rows.length < 2) return '';
    return `<section class="m-stack" aria-labelledby="mStackT"><h2 id="mStackT">Mes matières</h2>
      <ul class="ms-list" style="--n:${rows.length}">${rows.map((p, i) => `<li style="--k:${i};--c:${p.s.color || 'var(--accent)'}">
        <a class="ms-card" href="${link(p.s.id, p.s.root.id)}"><span class="ms-head"><b>${esc(p.s.title)}</b><small>${p.todo ? `${p.todo} à revoir` : 'À jour'}</small></span>
        <span class="ms-body">${svg(p.list, { size: 64, seed: p.s.id })}<span>${caption(p.c)}</span></span></a></li>`).join('')}</ul></section>`;
  }

  window.Cernes = { svg, caption, stack };
})();
