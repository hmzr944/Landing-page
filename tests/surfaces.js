/* Surfaces v2 (styles-v2.css, js/surfaces.js) : Desktop « Graphite », verre à quatre niveaux, lumière au pointeur, sève.
   - Graphite dans l'application installée (Tauri simulé) et dans le navigateur quand le thème résolu est sombre ; jamais
     quand « Clair » est choisi.
   - Niveaux : la barre latérale est en verre fumé (flou), les modules du Bento en voile (sans flou), le défi du jour en
     dépoli dense (opaque à 94 %).
   - Contrastes de la barre latérale (le nom « Arbor » était sombre sur sombre avant la v2).
   - Sève : l'anneau se remplit au premier affichage et au retour d'une séance, pas en revenant d'un autre écran.
   - Lumière : le reflet existant (.glass::after) prend la teinte sève, au survol à la souris ; rien en mouvement réduit.
   - Repli : « contraste élevé » rend les surfaces opaques.
   Lancer depuis la racine du dépôt :  node tests/surfaces.js   (Playwright requis). */
require('./ancienne-interface'); // interface d'avant la V2 (?flags=-v2) ; la V2 : tests/v2.js
const http = require('http');
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp' };
const server = http.createServer((req, res) => {
  const p = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]).replace(/^\/+/, '') || 'index.html');
  if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(p)] || 'application/octet-stream' });
  fs.createReadStream(p).pipe(res);
});
let failed = 0;
const check = (name, ok, extra = '') => { console.log(`${ok ? '✓' : '✗'} ${name}${extra ? ' : ' + extra : ''}`); if (!ok) failed++; };

const D = 86400000, now = Date.now();
const leaf = (id, title, srs) => ({ id, title, notes: `${title} : notion.`, explain: '', keyPoints: [`${title} : point clé`], exercises: [], srs, status: 'todo', collapsed: false, children: [] });
const days = {};
for (let i = 1; i < 8; i++) days[new Date(now - i * D).toISOString().slice(0, 10)] = { reviews: 4 + i, good: 3, correct: 3, newCards: 0, time: 300 };
function state(theme) {
  const m = { id: 'modsurf0001', title: 'Biologie', notes: '', explain: '', keyPoints: [], exercises: [], srs: null, status: 'todo', collapsed: false,
    module: { pretest: '', learned: true, generated: true, sources: [], date: '2026-01-01', lessonDone: { at: now - 2 * D, good: 4, asked: 5 } },
    children: [leaf('nsurf000001', 'Osmose', { s: 3, d: 6, last: now - 5 * D, due: now - D, reps: 2, lapses: 0, lastG: 3 }), leaf('nsurf000002', 'Mitose', { s: 30, d: 4, last: now - 2 * D, due: now + 25 * D, reps: 5, lapses: 0, lastG: 3 })] };
  const root = { id: 'rootsurf001', title: 'Biologie', notes: '', explain: '', keyPoints: [], exercises: [], srs: null, status: 'todo', collapsed: false, children: [m] };
  const m2 = { ...m, id: 'modsurf0002', title: 'Réseaux', children: [leaf('nsurf000003', 'DNS', { s: 30, d: 4, last: now - 2 * D, due: now + 25 * D, reps: 5, lapses: 0, lastG: 3 })] };
  const root2 = { ...root, id: 'rootsurf002', title: 'Réseaux', children: [m2] };
  return { subjects: [{ id: 'subjsurf001', title: 'Biologie', color: '#1E7A57', icon: 'leaf', createdAt: 1, updatedAt: now, program: true, root },
    { id: 'subjsurf002', title: 'Réseaux', color: '#3451D1', icon: 'code', createdAt: 1, updatedAt: now - 1000, program: true, root: root2 }],
    settings: { theme, mascot: false, newPerDay: 0, dailyGoal: 20 }, stats: { days, calib: {} }, trophies: {}, xp: 0 };
}

(async () => {
  await new Promise((r) => server.listen(0, r));
  const URL0 = `http://localhost:${server.address().port}/index.html`;
  const browser = await chromium.launch();
  const errors = [];
  async function open({ theme = 'dark', desk = true, scheme = 'dark', reducedMotion = 'no-preference', contrast = 'no-preference', width = 1440, height = 900 } = {}) {
    const ctx = await browser.newContext({ viewport: { width, height }, serviceWorkers: 'block', colorScheme: scheme, reducedMotion, contrast });
    await ctx.addInitScript(([d, dk]) => {
      if (!sessionStorage.getItem('s')) { sessionStorage.setItem('s', 1); localStorage.clear(); localStorage.setItem('arbor:v1', d); localStorage.setItem('arbor:journey', JSON.stringify({ workspace: 'student', done: true, studentDone: true })); localStorage.setItem('arbor:welcome', '{"how":"test"}'); localStorage.setItem('arbor:intro', '1'); }
      if (dk) window.__TAURI_INTERNALS__ = { invoke: () => Promise.resolve(null), transformCallback: () => 0 };
    }, [JSON.stringify(state(theme)), desk]);
    const page = await ctx.newPage();
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(URL0); await page.waitForTimeout(1200);
    return { ctx, page };
  }
  const graphite = (page) => page.evaluate(() => document.documentElement.classList.contains('graphite'));

  /* A. Quand le graphite s'applique */
  {
    const { ctx, page } = await open({ theme: 'dark' });
    check('Application, thème sombre : graphite', await graphite(page));
    const st = await page.evaluate(() => {
      const cs = (s) => getComputedStyle(document.querySelector(s));
      const blur = (s) => { const c = cs(s); return c.backdropFilter || c.webkitBackdropFilter || 'none'; };
      return { bar: blur('.topbar'), tile: blur('.b-goal'), hero: blur('.b-hero'), heroBg: cs('.b-hero').backgroundColor,
        brand: cs('.topbar .brand-name').color, bg: getComputedStyle(document.body).backgroundColor };
    });
    check('Barre latérale en verre fumé (flou + saturation)', /blur\(28px\)/.test(st.bar) && /saturate\(1\.8|saturate\(180/.test(st.bar), st.bar);
    check('Modules du Bento en voile, sans flou', st.tile === 'none', st.tile);
    check('Défi du jour en dépoli dense (94 %), sans flou', st.hero === 'none' && /0\.94\)$/.test(st.heroBg), `${st.hero} ${st.heroBg}`);
    check('Nom « Arbor » clair sur la barre graphite', /rgb\(2[23]\d, 2[23]\d, 2[23]\d\)/.test(st.brand), st.brand);
    check('Fond graphite #16191B', st.bg === 'rgb(22, 25, 27)', st.bg);
    // Changer le thème pour « Clair » retire le graphite tout de suite
    await page.evaluate(() => { document.documentElement.dataset.theme = 'light'; });
    await page.waitForTimeout(50);
    check('Choisir « Clair » retire le graphite', !(await graphite(page)));
    await ctx.close();
  }
  {
    const { ctx, page } = await open({ theme: 'auto', scheme: 'dark' });
    check('Application, « Automatique » + système sombre : graphite', await graphite(page));
    await ctx.close();
  }
  {
    const { ctx, page } = await open({ theme: 'auto', scheme: 'light' });
    check('Application, « Automatique » + système clair : pas de graphite', !(await graphite(page)));
    await ctx.close();
  }
  {
    const { ctx, page } = await open({ theme: 'dark', desk: false });
    check('Navigateur, thème sombre : graphite aussi', await graphite(page));
    await ctx.close();
  }

  /* B. Sève : au premier affichage et au retour d'une séance seulement */
  {
    const { ctx, page } = await open({ theme: 'dark' });
    const anim = () => page.evaluate(() => getComputedStyle(document.querySelector('.ring')).animationName);
    const home = async () => { await page.evaluate(() => { location.hash = '#/'; }); await page.waitForTimeout(120); return anim(); };
    await page.evaluate(() => { location.hash = '#/explorer'; }); await page.waitForTimeout(400);
    check('Retour à l\'accueil depuis un autre écran : rien ne se rejoue', (await home()) === 'none');
    await page.evaluate(() => { location.hash = '#/reviser'; }); await page.waitForTimeout(400);
    check('Retour à l\'accueil après une séance : la sève coule', (await home()) === 'ring-fill');
    const dur = await page.evaluate(() => parseFloat(getComputedStyle(document.querySelector('.b-week .day span')).animationDuration) * 1000);
    check('Barres de la semaine : 280 ms au plus (rythme Desktop)', dur > 0 && dur <= 280, `${dur} ms`);
    await ctx.close();
  }

  /* C. Lumière au pointeur (reflet existant de .glass, teinté sève) : visible au survol, rien en mouvement réduit */
  const glow = (page) => page.evaluate(() => getComputedStyle(document.querySelector('.b-goal'), '::after').opacity);
  {
    const { ctx, page } = await open({ theme: 'dark' });
    check('Hors survol : pas de reflet', (await glow(page)) === '0');
    const box = await page.locator('.b-goal').boundingBox();
    await page.mouse.move(box.x + 40, box.y + 30); await page.waitForTimeout(400);
    check('Survol d\'une tuile : le reflet sève apparaît', (await glow(page)) === '1');
    await ctx.close();
  }
  {
    const { ctx, page } = await open({ theme: 'dark', reducedMotion: 'reduce' });
    const box = await page.locator('.b-goal').boundingBox();
    await page.mouse.move(box.x + 40, box.y + 30); await page.waitForTimeout(400);
    check('Mouvement réduit : pas de reflet qui suit', (await glow(page)) === '0');
    await ctx.close();
  }

  /* D. Contraste élevé : surfaces opaques, plus de flou */
  {
    const { ctx, page } = await open({ theme: 'dark', contrast: 'more' });
    const bar = await page.evaluate(() => { const c = getComputedStyle(document.querySelector('.topbar')); return c.backdropFilter || c.webkitBackdropFilter || 'none'; });
    check('Contraste élevé : la barre n\'est plus floutée', bar === 'none', bar);
    await ctx.close();
  }

  /* E. Aucune largeur qui déborde, à 1200 et 1920 px */
  for (const width of [1200, 1920]) {
    const { ctx, page } = await open({ theme: 'dark', width });
    const sw = await page.evaluate(() => document.documentElement.scrollWidth);
    check(`Pas de débordement horizontal à ${width} px`, sw <= width, `${sw}`);
    await ctx.close();
  }

  /* F. Téléphone : la semaine en frise tout en haut, la pile « Mes matières » (la plus urgente devant), opaque */
  {
    const { ctx, page } = await open({ theme: 'light', desk: false, scheme: 'light', width: 390, height: 844 });
    const r = await page.evaluate(() => {
      const st = document.querySelector('.m-stack'); const lis = [...document.querySelectorAll('.ms-list > li')];
      const wk = document.querySelector('.today .b-week').getBoundingClientRect().top, hero = document.querySelector('.today .b-hero').getBoundingClientRect().top;
      return { shown: !!st && getComputedStyle(st).display !== 'none', n: lis.length, last: lis.length ? lis[lis.length - 1].querySelector('b').textContent : '',
        href: lis.length ? lis[0].querySelector('a').getAttribute('href') : '', bg: lis.length ? getComputedStyle(lis[0].querySelector('.ms-card')).backgroundColor : '', weekFirst: wk < hero };
    });
    check('Téléphone : la semaine passe au-dessus du défi du jour', r.weekFirst);
    check('Téléphone : pile de 2 matières, la plus urgente devant (Biologie)', r.shown && r.n === 2 && r.last === 'Biologie', JSON.stringify(r));
    check('Chaque carte de la pile ouvre sa matière', /^#\/s\/subjsurf00\d\//.test(r.href), r.href);
    check('Cartes de la pile opaques', /^rgb\(/.test(r.bg), r.bg);
    await page.evaluate(() => { location.hash = '#/progression'; }); await page.waitForTimeout(600);
    const c = await page.evaluate(() => [...document.querySelectorAll('.cn-list svg.cernes')].map((s) => ({ label: s.getAttribute('aria-label'), rings: s.querySelectorAll('path').length })));
    check('Progression : un cerne par matière, décrit en clair', c.length === 2 && /Biologie : 0 maîtrisée sur 2, 1 à revoir/.test(c.map((x) => x.label).join('|')), JSON.stringify(c));
    check('Un anneau par notion', c.map((x) => x.rings).join(',') === '2,1', c.map((x) => x.rings).join(','));
    await ctx.close();
  }
  {
    const { ctx, page } = await open({ theme: 'dark' });
    check('Ordinateur : pas de pile (réservée au téléphone)', await page.evaluate(() => { const s = document.querySelector('.m-stack'); return !s || getComputedStyle(s).display === 'none'; }));
    await ctx.close();
  }

  check('Aucune erreur JavaScript', errors.length === 0, errors.join(' | '));
  await browser.close(); server.close();
  console.log(failed ? `\n${failed} échec(s)` : '\nTous les tests passent');
  process.exit(failed ? 1 : 0);
})();
