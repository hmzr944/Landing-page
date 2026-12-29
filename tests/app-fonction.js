/* L'app doit fonctionner pour de vrai (retours de l'utilisatrice, décembre 2026) :
   - Réglages : choisir « Nuit » applique le thème tout de suite (avant, il fallait « Enregistrer »).
   - Parcours guidé : si le serveur de génération échoue (500 « erreur interne »), l'écran dit la cause en clair,
     montre le détail technique à part, propose « Réessayer » et le mode actif, qui marche sans serveur.
   - Mise en page de « Construire le parcours » : une seule colonne, choix en pastilles (boutons radio natifs).
   - Titre de l'écran : entrée à la première visite seulement ; rien en mouvement réduit.
   Le serveur est simulé (route Playwright) : aucun appel réel, aucune donnée envoyée.
   Lancer depuis la racine du dépôt :  node tests/app-fonction.js   (Playwright requis). */
require('./ancienne-interface'); // interface d'avant la V2 (?flags=-v2) ; la V2 : tests/v2.js
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp' };
const server = http.createServer((req, res) => {
  const p = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]).replace(/^\/+/, '') || 'index.html');
  if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(res);
});
let failed = 0;
const check = (name, ok, extra = '') => { console.log(`${ok ? '✓' : '✗'} ${name}${extra ? ' : ' + extra : ''}`); if (!ok) failed++; };

const now = Date.now();
const leaf = (id, title) => ({ id, title, notes: `${title} : passage de l'eau à travers une membrane semi-perméable, du milieu le moins concentré vers le plus concentré.`, explain: '', keyPoints: [], exercises: [], srs: null, status: 'todo', collapsed: false, children: [] });
const root = { id: 'rootfn00001', title: 'Biologie', notes: '', explain: '', keyPoints: [], exercises: [], srs: null, status: 'todo', collapsed: false, children: [leaf('nfn00000001', 'Osmose')] };
const STATE = { subjects: [{ id: 'subjfn00001', title: 'Biologie', color: '#1E7A57', icon: 'leaf', createdAt: 1, updatedAt: now, program: true, root }],
  settings: { theme: 'light', mascot: false, newPerDay: 0, dailyGoal: 20 }, stats: { days: {}, calib: {} }, trophies: {}, xp: 0 };
const AUTH = { access_token: 'jeton-de-test', refresh_token: 'r', expires_at: now + 3600e3, email: 'test@example.org' };

async function open(browser, { rm = 'no-preference', signed = false, desk = false } = {}) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, serviceWorkers: 'block', colorScheme: 'light', reducedMotion: rm });
  await ctx.route(/unpkg|fontshare|fonts\.(googleapis|gstatic)|cdnjs|jsdelivr|wikipedia|wikimedia/, (r) => r.fulfill({ status: 404, body: '' }));
  const calls = [];
  await ctx.route(/supabase\.co/, (r) => {
    const u = r.request().url();
    if (/functions\/v1\/tutor/.test(u)) { calls.push(JSON.parse(r.request().postData() || '{}').task); return r.fulfill({ status: 500, contentType: 'application/json', body: JSON.stringify({ error: 'erreur interne', detail: 'le modèle a renvoyé une réponse illisible' }) }); }
    return r.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
  });
  // desk : l'application installée (Tauri) garde la barre latérale ; le site web, lui, a la barre en pilule (tests/web-site-shell.js)
  if (desk) await ctx.addInitScript(() => { window.__TAURI_INTERNALS__ = { invoke: () => Promise.resolve(null), transformCallback: () => 0 }; });
  await ctx.addInitScript(([d, a]) => { if (!sessionStorage.getItem('s')) { sessionStorage.setItem('s', 1); localStorage.clear(); localStorage.setItem('arbor:v1', d); if (a) localStorage.setItem('arbor:auth', a); localStorage.setItem('arbor:journey', JSON.stringify({ workspace: 'student', done: true, studentDone: true })); localStorage.setItem('arbor:welcome', '{"how":"test"}'); localStorage.setItem('arbor:intro', '1'); } }, [JSON.stringify(STATE), signed ? JSON.stringify(AUTH) : '']);
  const page = await ctx.newPage(); const errs = []; page.on('pageerror', (e) => errs.push(e.message));
  await page.goto(`http://localhost:${server.address().port}/index.html#/`); await page.waitForTimeout(1200);
  return { ctx, page, errs, calls };
}

(async () => {
  await new Promise((r) => server.listen(0, r));
  const browser = await chromium.launch();
  {
    const { ctx, page, errs } = await open(browser);
    await page.evaluate(() => document.getElementById('settingsBtn').click());
    await page.waitForSelector('#dailyGoal', { state: 'visible' });
    check('F01 Réglages : plus de choix d’apparence, il n’y a qu’un thème', !(await page.$('#theme')));
    await page.emulateMedia({ colorScheme: 'dark' }); await page.waitForTimeout(100);
    const fonce = await page.evaluate(() => { const [r, g, b] = getComputedStyle(document.body).backgroundColor.match(/\d+/g).map(Number); return { t: document.documentElement.dataset.theme, clair: r + g + b > 600 }; });
    check('F02 téléphone en mode sombre : l’application reste claire', fonce.t === 'light' && fonce.clair, JSON.stringify(fonce));
    check('F03 aucune erreur JavaScript', !errs.length, errs.join(' | '));
    await ctx.close();
  }
  {
    const { ctx, page, errs, calls } = await open(browser, { signed: true });
    await page.evaluate(() => { location.hash = '#/apprendre/subjfn00001/nfn00000001'; }); await page.waitForTimeout(900);
    const lay = await page.evaluate(() => {
      const s = document.querySelector('.learn.learn-empty.build'), h = s.querySelector('h1'), e = s.querySelector('.learn-eyebrow'), p = s.querySelector('.build-lead');
      const c = (el) => { const r = el.getBoundingClientRect(); return Math.round(r.left + r.width / 2); };
      return { cols: getComputedStyle(s).gridTemplateColumns, hc: c(h), ec: c(e), pc: c(p), above: e.getBoundingClientRect().bottom <= h.getBoundingClientRect().top + 1, radios: s.querySelectorAll('.build-chip input[type=radio]').length };
    });
    check('F04 « Construire le parcours » : une seule colonne, titre sous l’étiquette, tout centré', lay.cols.split(' ').length === 1 && lay.above && Math.abs(lay.hc - lay.ec) < 4 && Math.abs(lay.hc - lay.pc) < 4, JSON.stringify(lay));
    check('F05 niveau et intention en pastilles (7 boutons radio natifs)', lay.radios === 7);
    await page.click('.build-chip:has(input[value="avance"])');
    check('F06 une pastille se choisit au clic', await page.$eval('input[value="avance"]', (e) => e.checked));
    await page.click('#buildForm button.big'); await page.waitForSelector('.build-err', { timeout: 8000 });
    const out = await page.evaluate(() => ({ err: document.querySelector('.build-err').textContent, det: (document.querySelector('.build-detail') || {}).textContent || '', btn: document.querySelector('#buildForm button.big').textContent, dis: document.querySelector('#buildForm button.big').disabled, alt: !!document.querySelector('#buildForm [data-actif="go"]') }));
    check('F07 le serveur a bien été appelé (fiche_rediger) avec le niveau choisi', calls.includes('fiche_rediger'), calls.join(','));
    check('F08 échec serveur : message en clair, jamais « erreur interne » seul', /n’a pas réussi à écrire/.test(out.err) && !/^erreur interne$/i.test(out.err.trim()), out.err);
    check('F09 le détail technique est montré à part', /réponse illisible/.test(out.det), out.det);
    check('F10 « Réessayer » et le mode actif sont proposés', out.btn.trim() === 'Réessayer' && !out.dis && out.alt, JSON.stringify(out));
    await page.click('#buildForm [data-actif="go"]'); await page.waitForTimeout(600);
    const actif = await page.evaluate(() => ({ build: !!document.querySelector('.learn.build'), n: document.querySelectorAll('#app textarea, #app .learn-stage, #app [class*="actif"]').length }));
    check('F11 le mode actif s’ouvre sans serveur : on peut avancer tout de suite', !actif.build && actif.n > 0, JSON.stringify(actif));
    check('F12 aucune erreur JavaScript', !errs.length, errs.join(' | '));
    await ctx.close();
  }
  {
    // Clé du fournisseur d'IA refusée (401) : le message dit que c'est la configuration, pas « réessaie dans un instant »
    const { ctx, page } = await open(browser, { signed: true });
    await ctx.route(/functions\/v1\/tutor/, (r) => r.fulfill({ status: 502, contentType: 'application/json', body: JSON.stringify({ error: 'la génération ne répond pas pour l’instant', detail: 'openai/gpt-oss-120b : 401 "Invalid API Key"' }) }));
    await page.evaluate(() => { location.hash = '#/apprendre/subjfn00001/nfn00000001'; }); await page.waitForTimeout(900);
    await page.click('#buildForm button.big'); await page.waitForSelector('.build-err', { timeout: 8000 });
    const t = await page.$eval('.build-err', (e) => e.textContent);
    check('F08b clé d’IA refusée (401) : « mal configuré », sans promettre qu’un nouvel essai suffira', /mal configuré/.test(t) && !/dans un instant/.test(t), t);
    await ctx.close();
  }
  {
    const { ctx, page } = await open(browser);
    const seen = await page.evaluate(() => new Promise((res) => {
      const out = [];
      const mo = new MutationObserver(() => { const h = document.querySelector('#app .d2-head'); if (h) out.push(h.classList.contains('v3-h-in')); });
      mo.observe(document.getElementById('app'), { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
      location.hash = '#/compagnon';
      setTimeout(() => { location.hash = '#/'; setTimeout(() => { out.length = 0; location.hash = '#/compagnon'; setTimeout(() => { mo.disconnect(); res(out); }, 500); }, 500); }, 1200);
    }));
    check('F13 le titre ne rejoue pas son entrée à la deuxième visite', !seen.includes(true), JSON.stringify(seen));
    await ctx.close();
  }
  {
    const { ctx, page } = await open(browser);
    const first = await page.evaluate(() => new Promise((res) => { location.hash = '#/studio'; setTimeout(() => res(!!document.querySelector('#app .d2-head.v3-h-in')), 120); }));
    check('F14 première visite : le titre de l’écran entre', first);
    await ctx.close();
    const r = await open(browser, { rm: 'reduce' });
    const rf = await r.page.evaluate(() => new Promise((res) => { location.hash = '#/studio'; setTimeout(() => res(!!document.querySelector('#app .v3-h-in')), 120); }));
    check('F15 mouvement réduit : aucune entrée animée', !rf);
    await r.ctx.close();
  }
  {
    // Barre latérale de l'application installée (≥ 1200 px) : rail d'icônes, choix gardé, pastille qui suit l'écran actif, libellés accessibles
    const { ctx, page, errs } = await open(browser, { desk: true });
    const w0 = await page.$eval('.topbar', (e) => e.getBoundingClientRect().width);
    const sec = await page.$$eval('.sp-nav .sp-sec', (x) => x.map((e) => e.textContent));
    check('F16 barre latérale : deux sections nommées (Apprendre, S’exercer), huit espaces', sec.join('|') === 'Apprendre|S’exercer' && (await page.$$('.sp-nav a[data-sp]')).length === 8, sec.join('|'));
    await page.evaluate(() => { location.hash = '#/compagnon'; }); await page.waitForTimeout(500);
    const ind = await page.evaluate(() => { const i = document.querySelector('.sp-ind'), a = document.querySelector('.sp-nav a[aria-current]'); return { t: i.style.transform, top: a.offsetTop, on: i.classList.contains('on'), sp: a.dataset.sp }; });
    check('F17 la pastille active glisse jusqu’à l’écran ouvert (Compagnon)', ind.on && ind.sp === 'compagnon' && ind.t === `translateY(${ind.top}px)`, JSON.stringify(ind));
    await page.click('#sideToggle'); await page.waitForTimeout(450);
    const mini = await page.evaluate(() => ({ w: document.querySelector('.topbar').getBoundingClientRect().width, exp: document.getElementById('sideToggle').getAttribute('aria-expanded'), ml: parseFloat(getComputedStyle(document.getElementById('app')).marginLeft), name: document.querySelector('.sp-nav a[data-sp="explorer"]').textContent.trim() }));
    check('F18 ‹ › réduit la barre en rail d’icônes ; le contenu reprend la place', w0 > 200 && mini.w < 90 && mini.exp === 'false' && mini.ml < 110, JSON.stringify({ w0, ...mini }));
    check('F19 en rail, chaque lien garde son nom (lecteurs d’écran, bulle au survol)', mini.name === 'Explorer');
    await page.hover('.sp-nav a[data-sp="explorer"]'); await page.waitForTimeout(250);
    check('F20 la bulle du libellé apparaît au survol', (await page.$eval('.sp-nav a[data-sp="explorer"] > span', (e) => getComputedStyle(e).opacity)) === '1');
    await page.reload(); await page.waitForTimeout(900);
    check('F21 le choix est gardé sur l’appareil', await page.evaluate(() => document.documentElement.classList.contains('side-mini')));
    await page.click('#sideToggle'); await page.waitForTimeout(450);
    check('F22 ‹ › la déplie à nouveau', (await page.$eval('.topbar', (e) => e.getBoundingClientRect().width)) > 200);
    check('F23 aucune erreur JavaScript', !errs.length, errs.join(' | '));
    await page.setViewportSize({ width: 1024, height: 768 }); await page.waitForTimeout(200);
    check('F24 sous 1200 px, pas de bouton ‹ › (barre du haut inchangée)', !(await page.isVisible('#sideToggle')));
    await ctx.close();
  }
  await browser.close(); server.close();
  console.log(failed ? `\n${failed} échec(s)` : '\nTous les tests passent');
  process.exit(failed ? 1 : 0);
})();
