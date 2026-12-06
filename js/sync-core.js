/* Synchronisation Learning : règles de fusion (pures, sans réseau ni stockage ; testées par tests/sync-core.js).
   Principe : fusion à trois voies. « base » = dernière version que cet appareil et le serveur avaient en commun.
   - un champ changé d'un seul côté : ce changement gagne ;
   - changé des deux côtés : rien n'est perdu (notes : les deux versions gardées, l'autre marquée ; titres : celui de
     cet appareil, l'autre signalé) ; mémoire (FSRS) : la révision la plus récente ; compteurs : les deux progrès s'additionnent ;
   - une partie supprimée d'un côté et modifiée de l'autre est gardée ; supprimée d'un côté et intacte de l'autre : supprimée.
   Sans base (première synchronisation de deux appareils), tout est gardé : union des parties, notes différentes conservées. */
(function (root) {
  const clone = (x) => (x === undefined ? undefined : JSON.parse(JSON.stringify(x)));
  // Comparaison stable (ordre des clés indifférent)
  function stable(x) {
    if (Array.isArray(x)) return `[${x.map(stable).join(',')}]`;
    if (x && typeof x === 'object') return `{${Object.keys(x).filter((k) => x[k] !== undefined).sort().map((k) => `${JSON.stringify(k)}:${stable(x[k])}`).join(',')}}`;
    return JSON.stringify(x === undefined ? null : x);
  }
  const same = (a, b) => stable(a) === stable(b);
  // Empreinte courte (FNV-1a) : savoir si un élément a changé depuis le dernier envoi sans garder de copie
  function hash(x) {
    const s = stable(x); let h = 0x811c9dc5;
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); }
    return (h >>> 0).toString(36) + ':' + s.length.toString(36);
  }

  /* Compteur à trois voies : les progrès faits de chaque côté depuis la base s'additionnent.
     Sans base : le plus grand (on ne peut pas savoir ce qui est commun ; on ne double jamais). */
  function counter(b, l, r) {
    l = +l || 0; r = +r || 0;
    if (b === undefined || b === null) return Math.max(l, r);
    b = +b || 0;
    return Math.max(0, b + (l - b) + (r - b), l, r);
  }
  // Objets de compteurs (statistiques par jour, compteurs d'activité, calibration [justes, total])
  function counters(b, l, r) {
    const out = {};
    const keys = new Set([...Object.keys(l || {}), ...Object.keys(r || {})]);
    keys.forEach((k) => {
      const lv = l && l[k], rv = r && r[k], bv = b ? b[k] : undefined;
      if (Array.isArray(lv) || Array.isArray(rv)) {
        const n = Math.max((lv || []).length, (rv || []).length);
        out[k] = Array.from({ length: n }, (_, i) => counter(bv ? bv[i] : (b ? 0 : undefined), (lv || [])[i], (rv || [])[i]));
      } else if ((lv && typeof lv === 'object') || (rv && typeof rv === 'object')) out[k] = counters(bv || (b ? {} : null), lv || {}, rv || {});
      else out[k] = counter(bv === undefined && b ? 0 : bv, lv, rv);
    });
    return out;
  }

  /* ---------- Profil : xp, trophées, statistiques ---------- */
  function mergeProfile(base, local, remote) {
    const b = base || null, l = local || {}, r = remote || {};
    const ls = l.stats || {}, rs = r.stats || {}, bs = (b && b.stats) || (b ? {} : null);
    const trophies = { ...(r.trophies || {}) };
    Object.entries(l.trophies || {}).forEach(([k, v]) => {
      const o = trophies[k];
      if (!o || v.tier > o.tier || (v.tier === o.tier && v.at < o.at)) trophies[k] = v;
    });
    const seen = new Set();
    const sessions = [...(ls.sessions || []), ...(rs.sessions || [])]
      .filter((x) => { const k = stable(x); if (seen.has(k)) return false; seen.add(k); return true; })
      .sort((x, y) => (y.at || 0) - (x.at || 0)).slice(0, 120);
    return {
      xp: counter(b ? b.xp : undefined, l.xp, r.xp),
      trophies,
      stats: {
        days: counters(bs ? bs.days || {} : null, ls.days, rs.days),
        calib: counters(bs ? bs.calib || {} : null, ls.calib, rs.calib),
        counters: counters(bs ? bs.counters || {} : null, ls.counters, rs.counters),
        hints: counter(bs ? bs.hints : undefined, ls.hints, rs.hints),
        illusions: counter(bs ? bs.illusions : undefined, ls.illusions, rs.illusions),
        bestStreak: Math.max(+ls.bestStreak || 0, +rs.bestStreak || 0),
        sessions,
      },
    };
  }

  /* ---------- Réglages partagés : clé par clé, le côté qui a changé gagne ; les deux → cet appareil ---------- */
  function mergeFlat(base, local, remote) {
    const out = {}, b = base || {};
    new Set([...Object.keys(local || {}), ...Object.keys(remote || {})]).forEach((k) => {
      const lv = (local || {})[k], rv = (remote || {})[k];
      out[k] = base && same(lv, b[k]) ? rv : lv !== undefined ? lv : rv;
    });
    return out;
  }

  /* ---------- Cours : fusion partie par partie ---------- */
  const TEXT = ['notes', 'explain'];
  const SIMPLE = ['title', 'collapsed', 'rappelJour', 'objectives', 'src', 'course', 'module', 'context', 'fiche'];
  function index(root) {
    const map = new Map();
    (function go(n, parent) { map.set(n.id, { n, parent, order: (parent ? map.get(parent).n.children : [n]).indexOf(n) }); (n.children || []).forEach((c) => go(c, n.id)); })(root, null);
    return map;
  }
  const own = (n) => { const o = { ...n }; delete o.children; return o; };
  const later = (a, b, k) => ((a && +a[k]) || 0) >= ((b && +b[k]) || 0) ? a : b;
  const unionBy = (a, b, key) => { const out = [...(a || [])], ks = new Set(out.map(key)); (b || []).forEach((x) => { if (!ks.has(key(x))) { out.push(x); ks.add(key(x)); } }); return out; };
  const unionDays = (a, b) => [...new Set([...(a || []), ...(b || [])])].sort().slice(-10);

  function mergeEv(b, l, r) {
    if (!l) return r; if (!r) return l;
    const out = { ...l, n: counter(b && b.n, l.n, r.n), ok: counter(b && b.ok, l.ok, r.ok), miss: counter(b && b.miss, l.miss, r.miss),
      last: Math.max(+l.last || 0, +r.last || 0), lastOkAt: Math.max(+l.lastOkAt || 0, +r.lastOkAt || 0), recall: unionDays(l.recall, r.recall) };
    ['app', 'app4', 'tr', 'tr4'].forEach((k) => { if (l[k] || r[k]) out[k] = unionDays(l[k], r[k]); });
    if (l.mis || r.mis) out.mis = unionBy(l.mis, r.mis, (m) => `${m.label}|${m.at}`).sort((x, y) => x.at - y.at).slice(-5);
    return out;
  }

  // Une partie présente des deux côtés
  function mergeNode(b, l, r, conflicts, ctx) {
    if (b && same(own(l), own(b))) return own(r);
    if (b && same(own(r), own(b))) return own(l);
    if (same(own(l), own(r))) return own(l);
    const out = own(l), bb = b || {};
    TEXT.forEach((k) => {
      const lv = l[k] || '', rv = r[k] || '', bv = bb[k] || '';
      if (lv === rv) return;
      if (b && lv === bv) out[k] = rv;
      else if (b && rv === bv) out[k] = lv;
      else if (!lv) out[k] = rv;
      else if (!rv || lv.includes(rv)) out[k] = lv;
      else if (rv.includes(lv)) out[k] = rv;
      else { out[k] = `${lv}\n\n---\n**Version d’un autre appareil** (${ctx.when}) :\n\n${rv}`; conflicts.push({ nid: l.id, field: k, title: l.title }); }
    });
    SIMPLE.forEach((k) => {
      if (same(l[k], r[k])) return;
      if (b && same(l[k], bb[k])) { if (r[k] === undefined) delete out[k]; else out[k] = clone(r[k]); return; }
      if (b && same(r[k], bb[k])) return;
      if (l[k] === undefined) { out[k] = clone(r[k]); return; }
      if (r[k] === undefined) return;
      if (k === 'title') conflicts.push({ nid: l.id, field: 'title', title: l.title, other: r.title });
      if (k === 'fiche') out.fiche = (+(r.fiche.at || r.fiche.createdAt || 0) > +(l.fiche.at || l.fiche.createdAt || 0)) ? clone(r.fiche) : l.fiche;
    });
    out.keyPoints = b && same(l.keyPoints, bb.keyPoints) ? clone(r.keyPoints || []) : b && same(r.keyPoints, bb.keyPoints) ? l.keyPoints : unionBy(l.keyPoints, r.keyPoints, (x) => x.trim().toLowerCase());
    out.exercises = b && same(l.exercises, bb.exercises) ? clone(r.exercises || []) : b && same(r.exercises, bb.exercises) ? l.exercises : unionBy(l.exercises, r.exercises, (e) => e.id || e.q);
    // Mémoire : la dernière révision faite, où qu'elle ait eu lieu (le journal des observations est fusionné à part)
    if (l.srs || r.srs) out.srs = clone(later(l.srs, r.srs, 'last'));
    if (l.bkt || r.bkt) out.bkt = clone(later(l.bkt, r.bkt, 'at'));
    if (l.lessonDone || r.lessonDone) out.lessonDone = clone(later(l.lessonDone, r.lessonDone, 'at'));
    if (l.ev || r.ev) out.ev = mergeEv(bb.ev, l.ev, r.ev);
    if (l.mesure || r.mesure) out.mesure = { ...(r.mesure || {}), ...(l.mesure || {}), ...(l.mesure && r.mesure ? { j7: l.mesure.j7 || r.mesure.j7, j30: l.mesure.j30 || r.mesure.j30 } : {}) };
    Object.keys(out).forEach((k) => out[k] === undefined && delete out[k]);
    out.status = !out.srs ? 'todo' : out.srs.s >= 21 ? 'done' : 'doing';
    return out;
  }

  function mergeSubject(base, local, remote, opts = {}) {
    const conflicts = [], dropped = [], ctx = { when: opts.when || 'autre appareil' };
    if (!local) return { subject: clone(remote), conflicts, dropped };
    if (!remote) return { subject: clone(local), conflicts, dropped };
    if (same(local, remote)) return { subject: clone(local), conflicts, dropped };
    const B = base ? index(base.root) : new Map(), L = index(local.root), R = index(remote.root);
    const keep = new Map(); // id → contenu fusionné (sans enfants)
    const changed = (side, id) => !B.has(id) || !same(own(side.get(id).n), own(B.get(id).n));
    new Set([...L.keys(), ...R.keys()]).forEach((id) => {
      const inL = L.has(id), inR = R.has(id), inB = B.has(id);
      if (inL && inR) keep.set(id, mergeNode(inB ? B.get(id).n : null, L.get(id).n, R.get(id).n, conflicts, ctx));
      else if (inL) { if (!inB || changed(L, id)) keep.set(id, own(L.get(id).n)); else dropped.push({ nid: id, title: L.get(id).n.title, side: 'remote' }); }
      else { if (!inB || changed(R, id)) keep.set(id, own(R.get(id).n)); else dropped.push({ nid: id, title: R.get(id).n.title, side: 'local' }); }
    });
    const rootId = local.root.id;
    keep.set(rootId, keep.get(rootId) || own(local.root));
    // Parent : celui du côté qui a déplacé la partie, sinon celui de cet appareil ; jamais de boucle
    const parentOf = new Map();
    keep.forEach((_, id) => {
      if (id === rootId) return;
      const lp = L.has(id) ? L.get(id).parent : undefined, rp = R.has(id) ? R.get(id).parent : undefined, bp = B.has(id) ? B.get(id).parent : undefined;
      let p = lp !== undefined && rp !== undefined ? (B.has(id) && lp === bp ? rp : lp) : lp !== undefined ? lp : rp;
      if (!keep.has(p)) p = [lp, rp].find((x) => x !== undefined && keep.has(x)) || rootId;
      parentOf.set(id, p);
    });
    const loops = (id) => { const seen = new Set(); let p = parentOf.get(id); while (p && p !== rootId) { if (p === id || seen.has(p)) return true; seen.add(p); p = parentOf.get(p); } return false; };
    parentOf.forEach((p, id) => { if (loops(id)) parentOf.set(id, rootId); });
    // Ordre : celui de cet appareil, puis les parties venues de l'autre côté, placées après leur voisine d'avant
    const kids = new Map([...keep.keys()].map((id) => [id, []]));
    const orderL = [...L.keys()], orderR = [...R.keys()];
    orderL.forEach((id) => { if (parentOf.has(id)) kids.get(parentOf.get(id)).push(id); });
    orderR.forEach((id) => {
      if (!parentOf.has(id) || L.has(id) && parentOf.get(id) === L.get(id).parent) return;
      const list = kids.get(parentOf.get(id));
      if (list.includes(id)) return;
      const sib = R.get(id).parent !== null ? R.get(R.get(id).parent).n.children.map((c) => c.id) : [];
      const prev = sib.slice(0, sib.indexOf(id)).reverse().find((x) => list.includes(x));
      list.splice(prev ? list.indexOf(prev) + 1 : list.length, 0, id);
    });
    // Parties déplacées côté distant et déjà rangées ailleurs : la liste ci-dessus garantit une seule place
    const build = (id) => ({ ...keep.get(id), children: kids.get(id).map(build) });
    const pick = (k) => (base && same(local[k], base[k]) ? remote[k] : local[k] !== undefined ? local[k] : remote[k]);
    const subject = { ...clone(local), title: pick('title'), color: pick('color'), icon: pick('icon'), root: build(rootId),
      createdAt: Math.min(+local.createdAt || Infinity, +remote.createdAt || Infinity), updatedAt: Math.max(+local.updatedAt || 0, +remote.updatedAt || 0) };
    ['program', 'examDate'].forEach((k) => { const v = pick(k); if (v === undefined) delete subject[k]; else subject[k] = clone(v); });
    if (local.graph || remote.graph) {
      const d = { ...((remote.graph && remote.graph.decisions) || {}) };
      Object.entries((local.graph && local.graph.decisions) || {}).forEach(([k, v]) => { if (!d[k] || (+v.at || 0) >= (+d[k].at || 0)) d[k] = v; });
      subject.graph = { v: 1, decisions: d };
    }
    if (subject.root.title !== subject.title) subject.root.title = subject.title;
    return { subject, conflicts, dropped };
  }

  /* Empreinte de contenu d'un cours (titre + titres des parties) : repère deux copies du même cours créées
     séparément (par exemple le cours de démonstration présent sur chaque appareil). */
  function contentKey(s) {
    const t = []; (function go(n) { t.push(String(n.title || '').trim().toLowerCase()); (n.children || []).forEach(go); })(s.root);
    return hash([String(s.title || '').trim().toLowerCase(), t]);
  }

  const api = { stable, same, hash, counter, counters, mergeProfile, mergeFlat, mergeSubject, contentKey };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.SyncCore = api;
})(typeof window !== 'undefined' ? window : globalThis);
