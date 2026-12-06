/* Synchronisation de l'espace personnel entre appareils (docs/sync-learning.md).
   Activée par la personne (Réglages → Compte). Rien n'est envoyé tant qu'elle ne l'a pas activée.
   Ce qui voyage : les cours (avec la mémoire de chaque partie), le journal des observations, le profil (XP, trophées,
   statistiques) et les réglages partagés. Ce qui reste sur l'appareil : thème, IA locale, position de la mascotte.
   Garde-fous :
   - avant toute synchronisation qui modifie ou ajoute des cours ici, une copie complète est gardée sur l'appareil
     (téléchargeable) ;
   - un cours supprimé sur un autre appareil n'est jamais effacé ici sans que la personne le confirme ;
   - jamais d'écrasement : le serveur refuse une écriture basée sur une version périmée, l'appareil fusionne (SyncCore) ;
   - hors ligne, tout reste local et part au retour du réseau. */
(function () {
  const META = 'arbor:sync';
  const DEVICE_ONLY = ['theme', 'localAI', 'localModel'];
  const C = window.SyncCore;
  let deps = null, running = null, timer = null, nudge = null;
  const listeners = new Set();
  let live = { phase: 'off', error: null };

  const readMeta = () => { try { return JSON.parse(localStorage.getItem(META)) || null; } catch (e) { return null; } };
  let meta = readMeta() || { on: false };
  const writeMeta = () => { try { localStorage.setItem(META, JSON.stringify(meta)); } catch (e) { /* la synchro reprendra au prochain envoi */ } };
  const fresh = () => ({ on: true, user: window.Tutor ? Tutor.userId() : '', device: Math.random().toString(36).slice(2, 10), rev: 0, items: {}, obsAt: 0, pendingDel: [], report: null, lastAt: 0 });

  /* ---------- Copies locales : base de fusion et sauvegarde d'avant synchronisation (IndexedDB) ---------- */
  let idb = null; const mem = new Map();
  function kv() {
    if (idb) return idb;
    idb = new Promise((resolve) => {
      try {
        const req = indexedDB.open('arbor-sync', 1);
        req.onupgradeneeded = () => req.result.createObjectStore('kv');
        req.onsuccess = () => resolve(req.result); req.onerror = () => resolve(null); req.onblocked = () => resolve(null);
      } catch (e) { resolve(null); }
    });
    return idb;
  }
  async function kvOp(mode, fn) {
    const db = await kv();
    if (!db) return fn(null);
    return new Promise((resolve) => {
      try { const t = db.transaction('kv', mode); const r = fn(t.objectStore('kv')); t.oncomplete = () => resolve(r && 'result' in r ? r.result : r); t.onerror = () => resolve(null); }
      catch (e) { resolve(null); }
    });
  }
  const getKV = (k) => kvOp('readonly', (st) => (st ? st.get(k) : { result: mem.get(k) }));
  const setKV = (k, v) => kvOp('readwrite', (st) => (st ? st.put(v, k) : mem.set(k, v)));
  const delKV = (k) => kvOp('readwrite', (st) => (st ? st.delete(k) : mem.delete(k)));

  /* ---------- Ce que l'appareil envoie ---------- */
  const st = () => deps.state();
  const profileOf = (s) => ({ xp: s.xp || 0, trophies: s.trophies || {}, stats: { days: s.stats.days || {}, calib: s.stats.calib || {}, counters: s.stats.counters || {},
    hints: s.stats.hints || 0, illusions: s.stats.illusions || 0, bestStreak: s.stats.bestStreak || 0, sessions: s.stats.sessions || [] } });
  const settingsOf = (s) => { const o = { ...s.settings }; DEVICE_ONLY.forEach((k) => delete o[k]); delete o.apiKey; if (s.profile) o.profile = s.profile; return o; };
  function applyProfile(s, p) { s.xp = p.xp; s.trophies = p.trophies; Object.assign(s.stats, p.stats); }
  function applySettings(s, o) {
    const keep = Object.fromEntries(DEVICE_ONLY.map((k) => [k, s.settings[k]]));
    const { profile, ...rest } = o;
    s.settings = { ...s.settings, ...rest, ...keep };
    if (profile) s.profile = profile;
  }
  const key = (kind, id) => `${kind}:${id}`;

  /* ---------- Réseau ---------- */
  const rpc = (fn, body) => Tutor.rest(`/rest/v1/rpc/${fn}`, { body });

  async function backupBeforeChange(why) {
    if (meta._backedUp) return;
    meta._backedUp = true;
    await setKV('backup', { at: Date.now(), why, file: window.Store.backup(st()) });
  }

  /* ---------- Une synchronisation complète : recevoir, fusionner, envoyer ---------- */
  async function syncOnce() {
    const s = st(), report = { received: 0, sent: 0, merged: 0, conflicts: [], dropped: [], restored: [], deletedElsewhere: 0 };
    meta._backedUp = false;
    let changedHere = false;
    // 1. Recevoir tout ce qui a changé depuis la dernière fois
    let since = meta.rev || 0, more = true, guard = 0;
    while (more && guard++ < 200) {
      const page = await rpc('sync_pull', { p_since: since, p_limit: 500 });
      const obs = [];
      for (const it of page.items) {
        const k = key(it.kind, it.id), known = meta.items[k];
        if (known && known.v === it.version) continue; // notre propre envoi
        report.received++;
        if (it.kind === 'obs') { obs.push({ ...it.payload, id: it.id, rx: 1 }); meta.items[k] = { v: it.version }; continue; }
        if (it.kind === 'profile' || it.kind === 'settings') {
          const local = it.kind === 'profile' ? profileOf(s) : settingsOf(s);
          const base = await getKV('base:' + k);
          const merged = it.kind === 'profile' ? C.mergeProfile(base, local, it.payload) : C.mergeFlat(base, local, it.payload);
          if (!C.same(merged, local)) { await backupBeforeChange('profil'); (it.kind === 'profile' ? applyProfile : applySettings)(s, merged); changedHere = true; }
          meta.items[k] = { v: it.version, h: C.hash(it.payload) }; await setKV('base:' + k, it.payload);
          continue;
        }
        // Cours
        const i = s.subjects.findIndex((x) => x.id === it.id), local = i >= 0 ? s.subjects[i] : null;
        const untouched = local && known && known.h === C.hash(local);
        if (it.deleted) {
          if (local && untouched) {
            if (!meta.pendingDel.some((d) => d.id === it.id)) meta.pendingDel.push({ id: it.id, title: local.title, at: Date.now() });
            report.deletedElsewhere++;
          }
          meta.items[k] = { v: it.version, h: local && untouched ? known.h : undefined, del: true };
          await delKV('base:' + k);
          continue;
        }
        if (!local) {
          // Nouveau ici, ou supprimé ici mais modifié ailleurs entre-temps : la modification l'emporte, le cours revient
          await backupBeforeChange('cours reçu');
          if (known && !known.del) report.restored.push(it.payload.title);
          s.subjects.push(it.payload); changedHere = true;
        } else if (untouched) {
          await backupBeforeChange('cours mis à jour');
          s.subjects[i] = it.payload; changedHere = true;
        } else {
          await backupBeforeChange('fusion');
          const base = await getKV('base:' + k);
          const r = C.mergeSubject(base, local, it.payload, { when: new Date().toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }) });
          s.subjects[i] = r.subject; changedHere = true; report.merged++;
          r.conflicts.forEach((c) => report.conflicts.push({ ...c, subject: local.title }));
          r.dropped.forEach((d) => report.dropped.push({ ...d, subject: local.title }));
        }
        meta.pendingDel = meta.pendingDel.filter((d) => d.id !== it.id);
        meta.items[k] = { v: it.version, h: C.hash(it.payload) };
        await setKV('base:' + k, it.payload);
      }
      if (obs.length && window.Obs) await Obs.putMany(obs);
      since = page.rev; more = page.rev < page.head;
    }
    meta.rev = since;
    if (changedHere) { deps.save(); deps.applied && deps.applied(); }
    writeMeta();

    // 2. Envoyer ce qui a changé ici
    const out = [];
    const skip = deps.skip || (() => false);
    s.subjects.forEach((x) => {
      if (skip(x) || meta.pendingDel.some((d) => d.id === x.id)) return;
      const k = key('subject', x.id), known = meta.items[k], h = C.hash(x);
      if (!known || known.h !== h) out.push({ kind: 'subject', id: x.id, base: known ? known.v : 0, payload: x, _h: h });
    });
    Object.entries(meta.items).forEach(([k, v]) => {
      const [kind, id] = k.split(':');
      if (kind === 'subject' && !v.del && !s.subjects.some((x) => x.id === id)) out.push({ kind, id, base: v.v, deleted: true });
    });
    [['profile', profileOf(s)], ['settings', settingsOf(s)]].forEach(([kind, p]) => {
      const k = key(kind, 'me'), known = meta.items[k], h = C.hash(p);
      if (!known || known.h !== h) out.push({ kind, id: 'me', base: known ? known.v : 0, payload: p, _h: h });
    });
    if (window.Obs) {
      const mine = (await Obs.all()).filter((o) => !o.rx && o.at > (meta.obsAt || 0) && /^[A-Za-z0-9_-]{1,40}$/.test(o.id));
      mine.forEach((o) => { const { id, ...p } = o; out.push({ kind: 'obs', id, base: 0, payload: p, _at: o.at }); });
    }
    let conflicts = 0;
    for (let i = 0; i < out.length; i += 100) {
      const batch = out.slice(i, i + 100);
      const r = await rpc('sync_push', { p_items: batch.map(({ _h, _at, ...x }) => ({ ...x, device: meta.device })) });
      for (const a of r.accepted) {
        const sent = batch.find((x) => x.kind === a.kind && x.id === a.id);
        const k = key(a.kind, a.id);
        if (a.kind === 'obs') { meta.obsAt = Math.max(meta.obsAt || 0, sent._at || 0); continue; }
        if (sent.deleted) { meta.items[k] = { v: a.version, del: true }; await delKV('base:' + k); }
        else { meta.items[k] = { v: a.version, h: sent._h }; await setKV('base:' + k, sent.payload); }
        report.sent++;
      }
      conflicts += r.conflicts.length;
      // Le serveur a oublié l'élément (données en ligne effacées) : on le renverra comme nouveau au prochain tour
      r.conflicts.filter((c) => c.version === null).forEach((c) => { delete meta.items[key(c.kind, c.id)]; });
      writeMeta();
    }
    return { report, conflicts };
  }

  async function sync(reason) {
    if (!meta.on) return status();
    if (running) return running;
    if (!navigator.onLine) { set('offline'); return status(); }
    if (!window.Tutor || !Tutor.signedIn()) { set('auth'); return status(); }
    // Un autre compte connecté sur cet appareil : on n'envoie jamais les cours d'une personne sur le compte d'une autre
    if (meta.user && Tutor.userId() !== meta.user) { set('auth', 'un autre compte est connecté ; reconnecte le compte d’origine ou arrête la synchronisation'); return status(); }
    running = (async () => {
      set('syncing');
      try {
        let total = null;
        for (let round = 0; round < 3; round++) {
          const { report, conflicts } = await syncOnce();
          total = total ? { received: total.received + report.received, sent: total.sent + report.sent, merged: total.merged + report.merged,
            conflicts: total.conflicts.concat(report.conflicts), dropped: total.dropped.concat(report.dropped), restored: total.restored.concat(report.restored), deletedElsewhere: total.deletedElsewhere + report.deletedElsewhere } : report;
          if (!conflicts) break; // quelqu'un a écrit entre-temps : on reçoit sa version, on fusionne, on renvoie
        }
        meta.lastAt = Date.now(); meta.report = { ...total, at: meta.lastAt, reason }; writeMeta();
        set('idle');
      } catch (e) {
        set(e.kind === 'offline' ? 'offline' : e.kind === 'auth' ? 'auth' : 'error', e.message);
      } finally { running = null; }
      return status();
    })();
    return running;
  }

  /* ---------- État visible ---------- */
  function set(phase, error = null) { live = { phase, error }; listeners.forEach((f) => { try { f(status()); } catch (e) { /* rien */ } }); }
  function status() {
    return { on: !!meta.on, phase: meta.on ? live.phase === 'off' ? 'idle' : live.phase : 'off', error: live.error, lastAt: meta.lastAt || 0,
      report: meta.report || null, pendingDel: meta.on ? [...(meta.pendingDel || [])] : [] };
  }
  const onChange = (f) => { listeners.add(f); return () => listeners.delete(f); };

  /* ---------- Décisions de la personne ---------- */
  async function enable() {
    if (!window.Tutor || !Tutor.signedIn()) { const e = new Error('Connecte-toi d’abord.'); e.kind = 'auth'; throw e; }
    meta = fresh(); writeMeta();
    await setKV('backup', { at: Date.now(), why: 'activation', file: window.Store.backup(st()) });
    start();
    return sync('activation');
  }
  function disable() { meta = { on: false }; writeMeta(); stop(); set('off'); }
  // Supprimer ici aussi un cours supprimé sur un autre appareil (après une copie de sauvegarde)
  async function confirmDelete(id) {
    const s = st(), x = s.subjects.find((y) => y.id === id);
    if (x) { await setKV('backup', { at: Date.now(), why: 'suppression confirmée', file: window.Store.backup(s) }); s.subjects = s.subjects.filter((y) => y.id !== id); deps.save(); deps.applied && deps.applied(); }
    meta.pendingDel = meta.pendingDel.filter((d) => d.id !== id); meta.items[key('subject', id)] = { ...(meta.items[key('subject', id)] || {}), del: true }; writeMeta(); set(live.phase);
  }
  // Garder le cours : il est renvoyé aux autres appareils
  function keep(id) {
    const k = key('subject', id);
    meta.pendingDel = meta.pendingDel.filter((d) => d.id !== id);
    meta.items[k] = { v: (meta.items[k] || {}).v || 0, h: 'garde' }; writeMeta();
    return sync('garder');
  }
  async function forget() { await rpc('sync_forget', {}); meta = fresh(); writeMeta(); set('idle'); }
  const lastBackup = () => getKV('backup');

  /* ---------- Déclencheurs : lancement, toutes les 5 minutes, retour du réseau, peu après une modification ---------- */
  function start(d) {
    if (d) deps = d;
    if (!deps || !meta.on || timer) return;
    timer = setInterval(() => sync('periodique'), 5 * 60e3);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    setTimeout(() => sync('lancement'), 1200);
  }
  function stop() { clearInterval(timer); timer = null; window.removeEventListener('online', onOnline); window.removeEventListener('offline', onOffline); }
  const onOnline = () => sync('reseau');
  const onOffline = () => set('offline');
  function touched() { if (!meta.on) return; clearTimeout(nudge); nudge = setTimeout(() => sync('modification'), 20e3); }


  /* ---------- Panneau « Synchroniser mes cours » (Réglages → Compte) ---------- */
  const hm = (t) => new Date(t).toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  const plural = (n, one, many) => `${n} ${n > 1 ? many : one}`;
  function phaseText(x) {
    if (!x.on) return 'Désactivée : tes cours restent seulement sur cet appareil.';
    return {
      syncing: 'Synchronisation en cours…',
      offline: 'Hors ligne : tes changements sont gardés ici et partiront au retour du réseau.',
      auth: 'Connexion nécessaire : reconnecte-toi pour reprendre la synchronisation. Rien n’est perdu ici.',
      error: `La synchronisation n’a pas abouti (${x.error || 'erreur'}). Rien n’a été effacé ; nouvel essai automatique dans 5 minutes.`,
    }[x.phase] || (x.lastAt ? `À jour · dernière synchronisation le ${hm(x.lastAt)}` : 'Activée : première synchronisation à venir.');
  }
  function reportText(r) {
    if (!r) return '';
    const parts = [];
    if (r.received) parts.push(`${plural(r.received, 'élément reçu', 'éléments reçus')}`);
    if (r.sent) parts.push(`${plural(r.sent, 'envoyé', 'envoyés')}`);
    let t = parts.length ? `Dernière fois : ${parts.join(', ')}.` : 'Dernière fois : rien à échanger.';
    if (r.merged) t += ` ${plural(r.merged, 'cours modifié', 'cours modifiés')} sur deux appareils, fusionné${r.merged > 1 ? 's' : ''}.`;
    return t;
  }
  function panel(box, ui) {
    const { ic, esc, toast, download } = ui;
    const paint = () => {
      const x = status();
      const conflicts = (x.report && x.report.conflicts) || [];
      const dropped = ((x.report && x.report.dropped) || []).filter((d) => d.side === 'local');
      box.innerHTML = `<h4 class="sync-title">${ic('arrows-clockwise')}Synchroniser mes cours entre mes appareils</h4>
        <p class="hint sync-state" data-phase="${x.phase}" role="status" aria-live="polite">${esc(phaseText(x))}</p>
        ${x.on ? `<p class="hint">${esc(reportText(x.report))}</p>` : `<p class="hint">Tes cours, ta progression, ton journal de réponses et tes réglages sont copiés sur ton compte pour les retrouver sur ton téléphone, ta tablette ou ton ordinateur. Stockés chez notre hébergeur (Supabase), chiffrés sur ses disques mais pas de bout en bout. Une copie de ce qui est sur cet appareil est gardée avant la première synchronisation. Tu peux arrêter et effacer la copie en ligne quand tu veux.</p>`}
        ${conflicts.length ? `<div class="sync-note" role="note"><p><b>${plural(conflicts.length, 'texte modifié', 'textes modifiés')} sur deux appareils à la fois.</b> Les deux versions sont gardées, l’autre est marquée « Version d’un autre appareil » :</p><ul>${conflicts.slice(0, 6).map((c) => `<li>${esc(c.subject)} → ${esc(c.title || '')}${c.field === 'title' ? ` (titre aussi nommé « ${esc(c.other || '')} » ailleurs)` : ''}</li>`).join('')}</ul></div>` : ''}
        ${x.report && x.report.restored && x.report.restored.length ? `<p class="hint">Supprimé ici mais modifié sur un autre appareil entre-temps, donc gardé : ${x.report.restored.map((t) => `« ${esc(t)} »`).join(', ')}. Supprime-le de nouveau si tu n’en veux plus.</p>` : ''}
        ${dropped.length ? `<p class="hint">${plural(dropped.length, 'partie supprimée', 'parties supprimées')} sur un autre appareil a été retirée ici aussi (copie gardée).</p>` : ''}
        ${x.pendingDel.length ? `<div class="sync-note" role="note"><p><b>Supprimé sur un autre appareil.</b> Rien n’est effacé ici sans ton accord :</p>${x.pendingDel.map((d) => `<div class="row-btns sync-del"><span>${esc(d.title)}</span><button type="button" class="btn danger sm" data-sync-del="${esc(d.id)}">${ic('trash')}Supprimer ici aussi</button><button type="button" class="btn ghost sm" data-sync-keep="${esc(d.id)}">Le garder partout</button></div>`).join('')}</div>` : ''}
        <div class="row-btns">${x.on
          ? `<button type="button" class="btn sm" data-sync-now ${x.phase === 'syncing' ? 'disabled' : ''}>${ic('arrows-clockwise')}Synchroniser maintenant</button><button type="button" class="btn ghost sm" data-sync-backup>${ic('download-simple')}Copie d’avant synchronisation</button><button type="button" class="btn ghost sm" data-sync-off>Arrêter sur cet appareil</button>`
          : `<button type="button" class="btn sm" data-sync-on>${ic('arrows-clockwise')}Activer la synchronisation</button>`}</div>
        ${x.on ? `<details class="sync-forget"><summary>Effacer la copie en ligne</summary><p class="hint">Les cours restent sur tes appareils. Arrête d’abord la synchronisation sur tes autres appareils, sinon ils renverront leurs cours.</p><button type="button" class="btn danger sm" data-sync-forget>${ic('trash')}Effacer la copie en ligne</button></details>` : ''}`;
      const on = (sel, fn) => { const b = box.querySelector(sel); if (b) b.onclick = fn; };
      on('[data-sync-on]', async () => { try { await enable(); } catch (e) { toast(e.message, 'error'); } paint(); });
      on('[data-sync-now]', () => sync('manuel'));
      on('[data-sync-off]', () => { disable(); toast('Synchronisation arrêtée sur cet appareil'); paint(); });
      on('[data-sync-backup]', async () => { const b = await lastBackup(); if (!b) { toast('Aucune copie gardée pour l’instant'); return; } download(JSON.stringify(b.file, null, 2), `arbor-avant-synchro-${new Date(b.at).toISOString().slice(0, 10)}.json`); });
      on('[data-sync-forget]', async () => { if (!confirm('Effacer la copie en ligne de tes cours ? Ils restent sur cet appareil.')) return; try { await forget(); toast('Copie en ligne effacée', 'success'); } catch (e) { toast(e.message, 'error'); } paint(); });
      box.querySelectorAll('[data-sync-del]').forEach((b) => { b.onclick = async () => { await confirmDelete(b.dataset.syncDel); toast('Cours supprimé ici (copie gardée)'); paint(); }; });
      box.querySelectorAll('[data-sync-keep]').forEach((b) => { b.onclick = async () => { await keep(b.dataset.syncKeep); paint(); }; });
    };
    paint();
    const off = onChange(() => { if (!box.isConnected) { off(); return; } paint(); });
  }

  window.Sync = { panel, start, sync, status, onChange, enable, disable, confirmDelete, keep, forget, lastBackup, touched, _meta: () => meta };
})();
