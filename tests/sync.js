/* Synchronisation Learning entre deux appareils, de bout en bout : deux navigateurs (« téléphone » et « ordinateur »)
   connectés au même compte, et les vraies fonctions SQL de la migration 016 sur un PostgreSQL temporaire.
   Seul le transport est simulé : la requête REST du navigateur est rejouée par psql sous l'identité du jeton.
   Lancer depuis la racine du dépôt :  node tests/sync.js */
const http = require('http');
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');
const PG = require('./db/pg.js');

const ROOT = path.resolve(__dirname, '..');
const SB = 'https://nnqtgwgwalbbhqzceged.supabase.co';
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png' };
const server = http.createServer((req, res) => {
  const p = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]).replace(/^\/+/, '') || 'index.html');
  if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(p)] || 'application/octet-stream' });
  fs.createReadStream(p).pipe(res);
});

let failed = 0;
const check = (name, ok, extra = '') => { console.log(`${ok ? '✓' : '✗'} ${name}${extra ? ' : ' + extra : ''}`); if (!ok) failed++; };
const U1 = '00000000-0000-0000-0000-0000000000a1', U2 = '00000000-0000-0000-0000-0000000000a2';
const jwt = (sub) => `x.${Buffer.from(JSON.stringify({ sub })).toString('base64url')}.y`;
const node = (id, title, extra = {}) => ({ id, title, notes: '', explain: '', keyPoints: [], exercises: [], srs: null, status: 'todo', collapsed: false, children: [], ...extra });
const subject = (id, title, kids) => ({ id, title, color: '#1E7A57', icon: 'leaf', createdAt: 1, updatedAt: 1, root: { ...node(`${id}r`, title), children: kids } });

(async () => {
  const pg = PG.start(['supabase/migrations/016_learning_sync.sql']);
  if (!pg) { console.log('– PostgreSQL introuvable : synchronisation NON VÉRIFIÉE (non exécutée)'); process.exit(process.env.CI ? 1 : 0); }
  pg.psql(`insert into auth.users values ('${U1}', 'a@exemple.fr'), ('${U2}', 'b@exemple.fr');`);
  await new Promise((r) => server.listen(0, r));
  const URL0 = `http://localhost:${server.address().port}/index.html`;
  const browser = await chromium.launch();
  const errors = [];

  async function device(name, subjects, user = U1) {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block', reducedMotion: 'reduce' });
    const auth = JSON.stringify({ access_token: jwt(user), refresh_token: 'rt', expires_at: Date.now() + 3600e3, email: 'a@exemple.fr' });
    await ctx.addInitScript(([au, st]) => {
      try {
        if (!sessionStorage.getItem('s')) {
          sessionStorage.setItem('s', 1); localStorage.clear();
          localStorage.setItem('arbor:v1', st);
          localStorage.setItem('arbor:welcome', '{"how":"test"}');
          localStorage.setItem('arbor:auth', au);
          localStorage.setItem('arbor:journey', JSON.stringify({ workspace: 'student', done: true, studentDone: true }));
        }
        localStorage.setItem('arbor:intro', '1');
      } catch (e) { /* about:blank */ }
    }, [auth, JSON.stringify({ subjects, settings: { dailyGoal: 15 }, stats: { days: {}, calib: {} }, xp: 40, profile: { goal: 'test' } })]);
    const page = await ctx.newPage();
    page.on('pageerror', (e) => errors.push(`${name}: ${e.message}`));
    const net = { cut: 0, calls: [] };
    await page.route(`${SB}/**`, async (route) => {
      const u = route.request().url();
      const m = u.match(/\/rest\/v1\/rpc\/(sync_push|sync_pull|sync_forget)/);
      if (!m) return route.fulfill({ status: 200, contentType: 'application/json', body: u.includes('/auth/v1/settings') ? '{"external":{"email":true}}' : '[]' });
      if (net.cut > 0) { net.cut--; return route.abort('connectionreset'); }
      const sub = JSON.parse(Buffer.from(route.request().headers().authorization.split('.')[1], 'base64url').toString()).sub;
      const b = route.request().postDataJSON() || {};
      net.calls.push({ fn: m[1], sub });
      const sql = m[1] === 'sync_push' ? `select public.sync_push('${JSON.stringify(b.p_items).replace(/'/g, "''")}'::jsonb);`
        : m[1] === 'sync_pull' ? `select public.sync_pull(${+b.p_since || 0}, ${+b.p_limit || 500});` : 'select public.sync_forget();';
      const r = pg.as(sub, sql);
      return route.fulfill({ status: r.ok ? 200 : 400, contentType: 'application/json', body: r.ok ? r.out : JSON.stringify({ message: r.err.slice(0, 200) }) });
    });
    await page.route(/^https:\/\/(?!nnqtgwgwalbbhqzceged)/, (r) => r.abort());
    await page.goto(URL0);
    await page.waitForSelector('#app', { state: 'attached' });
    await page.waitForFunction(() => window.Sync && window.Store);
    return { ctx, page, net };
  }
  const stateOf = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('arbor:v1')));
  const titlesOf = async (page) => (await stateOf(page)).subjects.map((s) => s.title).sort().join(',');
  const settled = (page, after) => page.waitForFunction((t) => { const s = Sync.status(); return s.lastAt > t && s.phase !== 'syncing'; }, after, { timeout: 15000 });
  const now = () => Date.now() - 1;
  // Modifie les données de l'appareil comme si l'appli les avait écrites, puis relance l'appli (la synchro démarre au lancement)
  async function editAndRelaunch(page, fn, arg) {
    const t = now();
    await page.evaluate(([f, a]) => { const st = JSON.parse(localStorage.getItem('arbor:v1')); new Function('st', 'a', f)(st, a); st.subjects.forEach((s) => { s.updatedAt = Date.now(); }); localStorage.setItem('arbor:v1', JSON.stringify(st)); }, [fn, arg]);
    await page.reload(); await page.waitForFunction(() => window.Sync);
    await settled(page, t);
  }
  const server1 = (sql) => pg.as(U1, sql).out;

  const tel = await device('téléphone', [subject('volcans01', 'Volcans', [node('formation1', 'Formation', { notes: 'Magma qui remonte.' }), node('types00001', 'Types')])]);
  const pc = await device('ordinateur', [subject('chimie0001', 'Chimie', [node('atomes0001', 'Atomes')])]);

  /* 1. Rien ne part sans accord */
  await tel.page.waitForTimeout(1600);
  check('SE1 désactivée par défaut : aucun appel de synchronisation tant que la personne ne l’a pas activée', tel.net.calls.length === 0 && pc.net.calls.length === 0);

  /* 2. Activation sur le téléphone, depuis Réglages → Compte */
  await tel.page.click('#settingsBtn');
  await tel.page.waitForSelector('[data-sync-on]');
  const intro = await tel.page.textContent('#syncBox');
  check('SE2 le panneau dit ce qui part, où, et que ce n’est pas chiffré de bout en bout', /cours, ta progression/.test(intro) && /Supabase/.test(intro) && /pas de bout en bout/.test(intro));
  let t = now();
  await tel.page.click('[data-sync-on]');
  await settled(tel.page, t);
  const st1 = await tel.page.textContent('.sync-state');
  check('SE3 après activation : état « À jour » annoncé (role=status)', /À jour/.test(st1) && await tel.page.getAttribute('.sync-state', 'role') === 'status', st1);
  check('SE4 le serveur a le cours, le profil et les réglages du téléphone', server1(`select string_agg(kind || ':' || item_id, ',' order by kind, item_id) from public.learning_sync;`) === 'profile:me,settings:me,subject:volcans01');
  const bk = await tel.page.evaluate(() => Sync.lastBackup());
  check('SE5 une copie complète de l’appareil est gardée avant la première synchronisation', bk && bk.why === 'activation' && bk.file.format === 'arbor-backup' && bk.file.data.subjects[0].title === 'Volcans');

  /* 3. Activation sur l'ordinateur, qui a déjà ses propres cours : migration sans perte */
  await pc.page.click('#settingsBtn'); await pc.page.waitForSelector('[data-sync-on]');
  t = now(); await pc.page.click('[data-sync-on]'); await settled(pc.page, t);
  check('SE6 première synchro d’un appareil déjà utilisé : ses cours restent et ceux du compte arrivent', await titlesOf(pc.page) === 'Chimie,Volcans');
  const xp = (await stateOf(pc.page)).xp;
  check('SE7 XP fusionnée sans doublement à la première synchro (40 et 40 → 40)', xp === 40, String(xp));
  t = now(); await tel.page.evaluate(() => Sync.sync('test')); await settled(tel.page, t);
  check('SE8 le téléphone reçoit le cours créé sur l’ordinateur', await titlesOf(tel.page) === 'Chimie,Volcans');

  /* 4. La même note modifiée sur les deux appareils avant de se synchroniser */
  const editNote = "const n = st.subjects.find((s) => s.id === 'volcans01').root.children[0]; n.notes = a;";
  await closeModal(tel.page); await closeModal(pc.page);
  await editAndRelaunch(tel.page, editNote, 'Version du téléphone : le magma remonte par les fissures.');
  await editAndRelaunch(pc.page, editNote, 'Version de l’ordinateur : chambre magmatique sous pression.');
  const notesPc = (await stateOf(pc.page)).subjects.find((s) => s.id === 'volcans01').root.children[0].notes;
  check('SE9 édition concurrente : les deux versions sont gardées sur l’ordinateur, rien n’est écrasé', notesPc.includes('téléphone') && notesPc.includes('ordinateur') && notesPc.includes('Version d’un autre appareil'), notesPc.slice(0, 120));
  const rep = await pc.page.evaluate(() => Sync.status().report);
  check('SE10 le conflit est signalé à la personne (partie et cours concernés)', rep && rep.conflicts.length === 1 && rep.conflicts[0].subject === 'Volcans');
  await pc.page.click('#settingsBtn'); await pc.page.waitForSelector('.sync-note');
  check('SE11 le panneau affiche le conflit en clair', /modifié sur deux appareils/.test(await pc.page.textContent('#syncBox')));
  await closeModal(pc.page);
  t = now(); await tel.page.evaluate(() => Sync.sync('test')); await settled(tel.page, t);
  const notesTel = (await stateOf(tel.page)).subjects.find((s) => s.id === 'volcans01').root.children[0].notes;
  check('SE12 le téléphone reçoit la version fusionnée : les deux appareils convergent', notesTel === notesPc);
  check('SE13 la version serveur n’a jamais été écrasée à l’aveugle (versions successives 1 → 3)', server1(`select version from public.learning_sync where item_id = 'volcans01';`) === '3');

  /* 5. Hors ligne : une observation faite sans réseau part au retour du réseau, toute seule */
  await pc.ctx.setOffline(true);
  await pc.page.evaluate(() => window.dispatchEvent(new Event('offline')));
  await pc.page.evaluate(() => Obs.add({ sid: 'chimie0001', nid: 'atomes0001', activity: 'rappel', outcome: 'juste' }));
  await pc.page.evaluate(() => Sync.sync('test'));
  const off = await pc.page.evaluate(() => Sync.status().phase);
  check('SE14 hors ligne : état « hors ligne » annoncé, rien n’est perdu', off === 'offline');
  t = now(); await pc.ctx.setOffline(false); await settled(pc.page, t);
  check('SE15 retour du réseau : synchronisation automatique, l’observation est sur le serveur', server1(`select count(*) from public.learning_sync where kind = 'obs';`) === '1');
  t = now(); await tel.page.evaluate(() => Sync.sync('test')); await settled(tel.page, t);
  const obsTel = await tel.page.evaluate(() => Obs.all());
  check('SE16 l’observation arrive dans le journal du téléphone (marquée reçue, pas renvoyée)', obsTel.length === 1 && obsTel[0].rx === 1 && obsTel[0].nid === 'atomes0001');
  t = now(); await tel.page.evaluate(() => Sync.sync('test')); await settled(tel.page, t);
  check('SE17 pas de doublon : une seule observation sur le serveur après plusieurs synchros', server1(`select count(*) from public.learning_sync where kind = 'obs';`) === '1');

  /* 6. Coupure réseau au milieu d'une synchronisation */
  await editAndRelaunch(tel.page, "st.subjects.find((s) => s.id === 'volcans01').root.children[1].keyPoints = ['Effusif', 'Explosif'];");
  await editAndRelaunch(pc.page, "st.subjects.find((s) => s.id === 'chimie0001').root.children[0].keyPoints = ['Noyau'];").catch(() => {});
  pc.net.cut = 1; // la prochaine requête échoue
  const before = await stateOf(pc.page);
  t = now(); await pc.page.evaluate(() => Sync.sync('test'));
  const ph = await pc.page.evaluate(() => Sync.status());
  check('SE18 réseau coupé en cours de route : erreur annoncée, données locales intactes', ['error', 'offline'].includes(ph.phase) && JSON.stringify((await stateOf(pc.page)).subjects) === JSON.stringify(before.subjects), ph.phase);
  t = now(); await pc.page.evaluate(() => Sync.sync('test')); await settled(pc.page, t);
  const pcState = await stateOf(pc.page);
  check('SE19 reprise : la synchro suivante aboutit et les deux modifications sont présentes', pcState.subjects.find((s) => s.id === 'volcans01').root.children[1].keyPoints.length === 2 && pcState.subjects.find((s) => s.id === 'chimie0001').root.children[0].keyPoints[0] === 'Noyau');

  /* 7. Suppression d'un cours sur un appareil : jamais effacé ailleurs sans confirmation */
  // Supprimé ici sans avoir reçu une modification faite ailleurs : la modification l'emporte, le cours revient (et c'est dit)
  await editAndRelaunch(tel.page, "st.subjects = st.subjects.filter((s) => s.id !== 'chimie0001');");
  const back = await tel.page.evaluate(() => Sync.status().report.restored);
  check('SE19b supprimé ici mais modifié ailleurs entre-temps : le cours revient et la personne en est informée', (await titlesOf(tel.page)).includes('Chimie') && back.includes('Chimie'));
  await editAndRelaunch(tel.page, "st.subjects = st.subjects.filter((s) => s.id !== 'chimie0001');");
  check('SE20 suppression sur le téléphone : pierre tombale envoyée', server1(`select deleted from public.learning_sync where item_id = 'chimie0001';`) === 't');
  t = now(); await pc.page.evaluate(() => Sync.sync('test')); await settled(pc.page, t);
  check('SE21 l’ordinateur garde le cours tant que la personne n’a pas confirmé', (await titlesOf(pc.page)).includes('Chimie'));
  await pc.page.click('#settingsBtn'); await pc.page.waitForSelector('[data-sync-del]');
  check('SE22 la décision est proposée : « Supprimer ici aussi » ou « Le garder partout »', /Supprimé sur un autre appareil/.test(await pc.page.textContent('#syncBox')) && await pc.page.isVisible('[data-sync-keep]'));
  await pc.page.click('[data-sync-del]');
  await pc.page.waitForFunction(() => !JSON.parse(localStorage.getItem('arbor:v1')).subjects.some((s) => s.id === 'chimie0001'));
  const bk2 = await pc.page.evaluate(() => Sync.lastBackup());
  check('SE23 suppression confirmée : le cours part, une copie qui le contient est gardée', bk2.why === 'suppression confirmée' && bk2.file.data.subjects.some((s) => s.title === 'Chimie'));
  await closeModal(pc.page);
  // « Le garder partout » : le cours supprimé sur le téléphone revient sur le téléphone
  await editAndRelaunch(tel.page, "st.subjects = st.subjects.filter((s) => s.id !== 'volcans01');");
  t = now(); await pc.page.evaluate(() => Sync.sync('test')); await settled(pc.page, t);
  await pc.page.click('#settingsBtn'); await pc.page.waitForSelector('[data-sync-keep]');
  t = now(); await pc.page.click('[data-sync-keep]'); await settled(pc.page, t);
  t = now(); await tel.page.evaluate(() => Sync.sync('test')); await settled(tel.page, t);
  check('SE23b « Le garder partout » : le cours reste ici et revient sur l’appareil où il avait été supprimé', (await titlesOf(pc.page)) === 'Volcans' && (await titlesOf(tel.page)) === 'Volcans'
    && server1(`select deleted from public.learning_sync where item_id = 'volcans01';`) === 'f');
  await closeModal(pc.page);

  /* 8. Un autre compte se connecte sur l'appareil : rien n'est envoyé sur son compte */
  await pc.page.evaluate((au) => localStorage.setItem('arbor:auth', au), JSON.stringify({ access_token: jwt(U2), refresh_token: 'rt', expires_at: Date.now() + 3600e3, email: 'b@exemple.fr' }));
  const n0 = pc.net.calls.length;
  const g = await pc.page.evaluate(() => Sync.sync('test'));
  check('SE24 autre compte connecté : synchronisation refusée, rien n’est envoyé ni lu', g.phase === 'auth' && pc.net.calls.length === n0 && pg.as(U2, 'select count(*) from public.learning_sync;').out === '0');

  /* 9. Arrêter puis effacer la copie en ligne (depuis le téléphone) */
  await tel.page.click('#settingsBtn'); await tel.page.waitForSelector('.sync-forget');
  tel.page.once('dialog', (d) => d.accept());
  await tel.page.click('.sync-forget summary'); await tel.page.click('[data-sync-forget]');
  await tel.page.waitForFunction(() => /effacée/.test(document.querySelector('.toasts') ? document.querySelector('.toasts').textContent : ''), null, { timeout: 5000 }).catch(() => {});
  check('SE25 « Effacer la copie en ligne » : plus rien sur le serveur, les cours restent sur l’appareil', server1('select count(*) from public.learning_sync;') === '0' && (await titlesOf(tel.page)) === 'Volcans');

  check('SE26 aucune erreur JavaScript pendant les scénarios', errors.length === 0, errors.slice(0, 3).join(' | '));
  await browser.close(); server.close(); pg.stop();
  console.log(failed ? `\n${failed} test(s) en échec` : '\nTous les tests passent');
  process.exit(failed ? 1 : 0);

  async function closeModal(page) { await page.keyboard.press('Escape'); await page.waitForTimeout(150); }
})().catch((e) => { console.error(e); process.exit(1); });
