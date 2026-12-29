/* App v3 (js/v3-app.js, fin de styles-v2.css) : l'application répond à la main, sans toucher aux données.
   - L'objet forêt de l'accueil (bandeau du site sur le web, défi du jour dans l'application), titre clair lisible ; jamais de texte sombre sur fond sombre ; Graphite inchangé.
   - Tuiles : lumière sous le pointeur et inclinaison de 3° au plus (souris) ; rien en mouvement réduit.
   - Action principale aimantée ; onde de sève au clic sur un bouton plein, retirée après son passage.
   - Aucune erreur JavaScript, aucun débordement, et la vraie navigation marche toujours.
   Lancer depuis la racine du dépôt :  node tests/app-v3.js   (Playwright requis). */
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

async function open(browser, { w = 1440, h = 900, theme = 'light', rm = 'no-preference' } = {}) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, serviceWorkers: 'block', colorScheme: theme, reducedMotion: rm });
  await ctx.route(/unpkg|fontshare|fonts\.(googleapis|gstatic)|cdnjs/, (r) => r.fulfill({ status: 404, body: '' }));
  await ctx.addInitScript(([d]) => { if (!sessionStorage.getItem('s')) { sessionStorage.setItem('s', 1); localStorage.clear(); localStorage.setItem('arbor:v1', d); localStorage.setItem('arbor:journey', JSON.stringify({ workspace: 'student', done: true, studentDone: true })); localStorage.setItem('arbor:welcome', '{"how":"test"}'); localStorage.setItem('arbor:intro', '1'); } }, [JSON.stringify(state(theme))]);
  const page = await ctx.newPage(); const errs = []; page.on('pageerror', (e) => errs.push(e.message));
  await page.goto(`http://localhost:${server.address().port}/index.html#/`); await page.waitForTimeout(1500);
  return { ctx, page, errs };
}
const spot = (page, sel) => page.$eval(sel, (e) => { const r = e.getBoundingClientRect(); return [r.x + r.width * 0.75, r.y + r.height * 0.25]; });
const BTN = '#app .today .b-hero .row-btns .btn.big';
const noNav = (page) => page.evaluate((s) => document.querySelector(s).addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); }, { capture: true, once: true }), BTN);

(async () => {
  await new Promise((r) => server.listen(0, r));
  const browser = await chromium.launch();
  {
    const { ctx, page, errs } = await open(browser);
    // Site web (docs/arbor-web-relie-au-site.md) : l'objet forêt est le bandeau d'accueil, la carte du jour est posée claire dessous,
    // comme les cartes du site sous leurs bandeaux. La règle tenue reste la même : jamais de texte sombre sur fond sombre.
    const hero = await page.evaluate(() => {
      const band = document.querySelector('#app .w-band'), e = document.querySelector('#app .today .b-hero');
      const t = e.querySelector('.big-label') || e.querySelector('h1'), cs = getComputedStyle(t);
      const c = band && band.querySelector('.w-claim'), bs = band && getComputedStyle(band, '::before');
      return { web: !!band, bg: band ? bs.backgroundImage : getComputedStyle(e).backgroundImage, fill: c ? getComputedStyle(c).color : (cs.webkitTextFillColor || cs.color),
        card: getComputedStyle(e).backgroundColor + ' ' + getComputedStyle(e).backgroundImage, title: cs.webkitTextFillColor || cs.color };
    });
    check('A01 l’objet forêt de l’accueil (dégradé vers #06251C) : bandeau du site sur le web, défi du jour dans l’application', /rgb\(6, 37, 28\)/.test(hero.bg), hero.bg.slice(0, 90));
    check('A02 son titre est clair, lisible sur la forêt', /rgb\(244, 241, 234\)/.test(hero.fill), hero.fill);
    if (hero.web) check('A02b sous le bandeau, la carte du jour est claire et son titre sombre (contraste tenu)', /rgb\(19, 32, 26\)/.test(hero.title) && !/rgb\(6, 37, 28\)/.test(hero.card), `${hero.title} | ${hero.card.slice(0, 60)}`);
    const [x, y] = await spot(page, '#app .b-goal');
    await page.mouse.move(x - 20, y); await page.mouse.move(x, y, { steps: 3 }); await page.waitForTimeout(150);
    const t = await page.$eval('#app .b-goal', (e) => ({ lit: e.classList.contains('lit'), glow: !!e.querySelector(':scope > .v3-glow'), rx: e.style.getPropertyValue('--rx'), ry: e.style.getPropertyValue('--ry') }));
    check('A03 tuile survolée : lumière sous le pointeur et inclinaison', t.lit && t.glow && t.rx !== '' && t.ry !== '', JSON.stringify(t));
    check('A04 inclinaison de 3° au plus', Math.abs(parseFloat(t.rx)) <= 2.5 && Math.abs(parseFloat(t.ry)) <= 2.5, `${t.rx} ${t.ry}`);
    await page.mouse.move(700, 880, { steps: 2 }); await page.waitForTimeout(150);
    check('A05 le pointeur parti, la tuile se repose', await page.$eval('#app .b-goal', (e) => !e.classList.contains('lit') && !e.style.getPropertyValue('--rx')));
    await page.$eval('#app .today .b-hero', (e) => e.scrollIntoView({ block: 'center' })); await page.waitForTimeout(150);
    const hp = await spot(page, '#app .today .b-hero');
    await page.mouse.move(hp[0], hp[1], { steps: 2 }); await page.waitForTimeout(100);
    check('A06 la lumière du défi suit le pointeur', /%$/.test(await page.$eval('#app .today .b-hero', (e) => e.style.getPropertyValue('--mx'))));
    // l'aimant et l'onde se vérifient sur le bouton à l'écran : sa position au pli dépend des polices installées (vérifiée par web-site-shell)
    await page.$eval(BTN, (e) => e.scrollIntoView({ block: 'center' })); await page.waitForTimeout(150);
    const bc = await page.$eval(BTN, (e) => { const r = e.getBoundingClientRect(); return [r.x + r.width * 0.8, r.y + r.height * 0.5]; });
    await page.mouse.move(bc[0], bc[1], { steps: 2 }); await page.waitForTimeout(100);
    check('A07 action principale aimantée vers le pointeur', /translate/.test(await page.$eval(BTN, (e) => e.style.transform)));
    await noNav(page);
    await page.mouse.down(); const rip = await page.$$eval(`${BTN} .v3-ripple`, (x) => x.length); await page.mouse.up();
    await page.waitForTimeout(800);
    check('A08 onde de sève au clic, puis retirée', rip === 1 && (await page.$$eval('.v3-ripple', (x) => x.length)) === 0, String(rip));
    await page.evaluate(() => { location.hash = '#/pratiquer'; }); await page.waitForTimeout(800);
    check('A09 la navigation reste celle de l’app (Pratiquer s’ouvre)', /pratiquer/.test(await page.evaluate(() => location.hash)) && (await page.$$('#app *')).length > 10);
    check('A10 aucune erreur JavaScript', !errs.length, errs.join(' | '));
    await ctx.close();
  }
  {
    const { ctx, page } = await open(browser, { rm: 'reduce' });
    const [x, y] = await spot(page, '#app .b-goal');
    await page.mouse.move(x - 20, y); await page.mouse.move(x, y, { steps: 3 }); await page.waitForTimeout(150);
    const tr = await page.$eval('#app .b-goal', (e) => getComputedStyle(e).transform);
    check('A11 mouvement réduit : aucune inclinaison', tr === 'none' || tr === 'matrix(1, 0, 0, 1, 0, 0)', tr);
    await noNav(page);
    await page.hover(BTN); await page.mouse.down(); const rip = await page.$$eval('.v3-ripple', (x) => x.length); await page.mouse.up();
    check('A12 mouvement réduit : ni onde ni aimant', rip === 0 && !(await page.$eval(BTN, (e) => e.style.transform)));
    await ctx.close();
  }
  for (const [w, h] of [[390, 844], [1024, 768]]) {
    const { ctx, page, errs } = await open(browser, { w, h });
    const sw = await page.evaluate(() => document.documentElement.scrollWidth);
    check(`A13 ${w} px : aucun débordement, aucune erreur`, sw <= w && !errs.length, `${sw} ${errs[0] || ''}`);
    await ctx.close();
  }
  await browser.close(); server.close();
  console.log(failed ? `\n${failed} échec(s)` : '\nTous les tests passent');
  process.exit(failed ? 1 : 0);
})();
