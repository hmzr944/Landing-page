/* Écrans v3 (styles-v3.css, js/spaces.js, js/v3-app.js) : chaque écran sert à quelque chose, sur ordinateur et téléphone.
   - Icônes embarquées (assets/phosphor) : elles s'affichent sans CDN, donc aussi hors ligne et dans l'app installée.
   - Ordinateur : chaque espace a son panneau « À côté » (à faire, semaine, aller vite) tiré des vraies données ;
     les états vides proposent une action (Studio : construire un parcours sur une vraie notion).
   - Téléphone : barre d'onglets à cinq entrées, bouton central vers Explorer, feuille « Tous tes espaces »
     (huit espaces, Échap et le fond la ferment, le focus revient au bouton).
   - Aucune erreur JavaScript, aucun débordement, sur toutes les routes, en clair et en sombre.
   Lancer depuis la racine du dépôt :  node tests/app-ecrans.js   (Playwright requis). */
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

// Données de démonstration (même jeu que tests/surfaces.js) : deux sujets, une révision due, une semaine d'historique
const D = 86400000, now = Date.now();
const leaf = (id, title, srs) => ({ id, title, notes: `${title} : notion.`, explain: '', keyPoints: [`${title} : point clé`], exercises: [], srs, status: 'todo', collapsed: false, children: [] });
const days = {};
for (let i = 1; i < 8; i++) days[new Date(now - i * D).toISOString().slice(0, 10)] = { reviews: 4 + i, good: 3, correct: 3, newCards: 0, time: 300 };
function state(theme) {
  const m = { id: 'modsurf0001', title: 'Biologie', notes: '', explain: '', keyPoints: [], exercises: [], srs: null, status: 'todo', collapsed: false,
    module: { pretest: '', learned: true, generated: true, sources: [], date: '2026-01-01', lessonDone: { at: now - 2 * D, good: 4, asked: 5 } },
    children: [leaf('nsurf000001', 'Osmose', { s: 3, d: 6, last: now - 5 * D, due: now - D, reps: 2, lapses: 0, lastG: 3 }), leaf('nsurf000002', 'Mitose', { s: 30, d: 4, last: now - 2 * D, due: now + 25 * D, reps: 5, lapses: 0, lastG: 3 })] };
  const root = { id: 'rootsurf001', title: 'Biologie', notes: '', explain: '', keyPoints: [], exercises: [], srs: null, status: 'todo', collapsed: false, children: [m] };
  return { subjects: [{ id: 'subjsurf001', title: 'Biologie', color: '#1E7A57', icon: 'leaf', createdAt: 1, updatedAt: now, program: true, root }],
    settings: { theme, mascot: false, newPerDay: 0, dailyGoal: 20 }, stats: { days, calib: {} }, trophies: {}, xp: 0 };
}

async function open(browser, { w = 1440, h = 900, theme = 'light', mobile = false } = {}) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, serviceWorkers: 'block', colorScheme: theme, hasTouch: mobile, isMobile: mobile });
  // seules les polices de texte externes sont coupées : les icônes doivent venir de l'app elle-même
  await ctx.route(/unpkg|fontshare|fonts\.(googleapis|gstatic)|cdnjs|jsdelivr/, (r) => r.fulfill({ status: 404, body: '' }));
  await ctx.addInitScript(([d]) => { if (!sessionStorage.getItem('s')) { sessionStorage.setItem('s', 1); localStorage.clear(); localStorage.setItem('arbor:v1', d); localStorage.setItem('arbor:journey', JSON.stringify({ workspace: 'student', done: true, studentDone: true })); localStorage.setItem('arbor:welcome', '{"how":"test"}'); localStorage.setItem('arbor:intro', '1'); } }, [JSON.stringify(state(theme))]);
  const page = await ctx.newPage(); const errs = []; page.on('pageerror', (e) => errs.push(e.message));
  await page.goto(`http://localhost:${server.address().port}/index.html#/`); await page.waitForTimeout(1500);
  return { ctx, page, errs };
}
const go = async (page, h) => { await page.evaluate((x) => { location.hash = x; }, h); await page.waitForTimeout(700); };
const ROUTES = ['#/', '#/explorer', '#/cours', '#/studio', '#/pratiquer', '#/connaissance', '#/compagnon', '#/progression', '#/s/subjsurf001/nsurf000001', '#/apprendre/subjsurf001/nsurf000001', '#/apprendre/demo', '#/reviser'];

(async () => {
  await new Promise((r) => server.listen(0, r));
  const browser = await chromium.launch();
  {
    const { ctx, page, errs } = await open(browser);
    const ico = await page.evaluate(async () => { await document.fonts.ready; const i = document.querySelector('.sp-nav a i'); return { ff: getComputedStyle(i).fontFamily, ok: document.fonts.check('16px Phosphor'), w: i.getBoundingClientRect().width }; });
    check('E01 icônes embarquées : la police d’icônes est chargée sans CDN, chaque lien de la barre latérale a son icône', /Phosphor/.test(ico.ff) && ico.ok && ico.w >= 14, JSON.stringify(ico));
    const spaces = ['#/explorer', '#/studio', '#/pratiquer', '#/connaissance', '#/compagnon'];
    const miss = [];
    for (const h of spaces) { await go(page, h); const r = await page.evaluate(() => ({ cards: document.querySelectorAll('#app .sp-rail .sr-card').length, todo: document.querySelectorAll('#app .sr-todo').length, ico: !!document.querySelector('#app .d2-head .d2-ico'), main: !!document.querySelector('#app .sp-main') })); if (r.cards !== 3 || !r.todo || !r.ico || !r.main) miss.push(`${h} ${JSON.stringify(r)}`); }
    check('E02 ordinateur : chaque espace a son icône, sa colonne et son panneau « À côté » (3 cartes, au moins une action)', !miss.length, miss.join(' | '));
    const pos = await page.evaluate(() => { const m = document.querySelector('#app .sp-main').getBoundingClientRect(), r = document.querySelector('#app .sp-rail').getBoundingClientRect(); return { right: r.left >= m.right, top: Math.abs(r.top - m.top) < 4 }; });
    check('E03 le panneau est à droite de la colonne principale, aligné en haut', pos.right && pos.top, JSON.stringify(pos));
    await go(page, '#/studio');
    const st = await page.evaluate(() => [...document.querySelectorAll('#app .sp-build a')].map((a) => a.getAttribute('href')));
    check('E04 Studio sans parcours : propose de construire le parcours de vraies notions (pas de page vide)', st.length >= 2 && st.every((h) => /^#\/apprendre\/subjsurf00\d\/nsurf\d+$/.test(h)), st.join(','));
    await page.click('#app .sp-build a'); await page.waitForTimeout(700);
    check('E05 et le lien mène à l’écran « Construire le parcours »', !!(await page.$('#app .learn.build')));
    await go(page, '#/explorer');
    await page.click('#app .sr-todo[data-act="session-start"]'); await page.waitForTimeout(800);
    check('E06 « À faire maintenant » : la révision due se lance vraiment', /#\/reviser/.test(await page.evaluate(() => location.hash)));
    check('E07 aucune erreur JavaScript (ordinateur)', !errs.length, errs.join(' | '));
    await ctx.close();
  }
  {
    const { ctx, page, errs } = await open(browser, { w: 390, h: 844, mobile: true });
    const items = await page.$$eval('.bottom-nav > :is(a, button) > span', (x) => x.map((e) => e.textContent.trim()));
    check('E08 téléphone : barre d’onglets à cinq entrées (Aujourd’hui, Mes cours, Apprendre, Progression, Plus)', items.join('|') === 'Aujourd’hui|Mes cours|Apprendre|Progression|Plus', items.join('|'));
    await page.tap('.bottom-nav .bn-fab'); await page.waitForTimeout(700);
    check('E09 le bouton central ouvre Explorer', /#\/explorer/.test(await page.evaluate(() => location.hash)));
    await page.tap('#bnMore'); await page.waitForTimeout(450);
    const o = await page.evaluate(() => ({ open: !document.getElementById('mSheet').hidden, n: document.querySelectorAll('#mGrid a').length, exp: document.getElementById('bnMore').getAttribute('aria-expanded'), inside: !!document.activeElement.closest('.m-sheet-panel'), bg: getComputedStyle(document.querySelector('.m-sheet-panel')).backgroundColor }));
    check('E10 « Plus » ouvre la feuille : les huit espaces, focus dedans, aria-expanded', o.open && o.n === 8 && o.exp === 'true' && o.inside, JSON.stringify(o));
    check('E11 la feuille est opaque (le texte derrière ne se mélange pas)', /rgb\(\d+, \d+, \d+\)$/.test(o.bg), o.bg);
    await page.keyboard.press('Escape'); await page.waitForTimeout(400);
    check('E12 Échap ferme la feuille et rend le focus au bouton Plus', await page.evaluate(() => document.getElementById('mSheet').hidden && document.activeElement.id === 'bnMore'));
    await page.tap('#bnMore'); await page.waitForTimeout(450);
    await page.tap('#mGrid a[data-msp="compagnon"]'); await page.waitForTimeout(700);
    check('E13 un espace choisi dans la feuille s’ouvre, la feuille se ferme', /#\/compagnon/.test(await page.evaluate(() => location.hash)) && await page.evaluate(() => document.getElementById('mSheet').hidden));
    await page.tap('#bnMore'); await page.waitForTimeout(450); await page.mouse.click(195, 60); await page.waitForTimeout(400);
    check('E14 toucher le fond ferme la feuille', await page.evaluate(() => document.getElementById('mSheet').hidden));
    const over = [];
    for (const h of ROUTES) { await go(page, h); const sw = await page.evaluate(() => document.documentElement.scrollWidth); if (sw > 391) over.push(`${h} ${sw}`); }
    check('E15 390 px : aucun débordement horizontal, sur toutes les routes', !over.length, over.join(' | '));
    check('E16 aucune erreur JavaScript (téléphone)', !errs.length, errs.join(' | '));
    await ctx.close();
  }
  for (const theme of ['light', 'dark']) {
    const { ctx, page, errs } = await open(browser, { theme });
    for (const h of ROUTES) await go(page, h);
    check(`E17 ${theme} : toutes les routes s’ouvrent sans erreur JavaScript`, !errs.length, errs.join(' | '));
    await ctx.close();
  }
  await browser.close(); server.close();
  console.log(failed ? `\n${failed} échec(s)` : '\nTous les tests passent');
  process.exit(failed ? 1 : 0);
})();
