/* Arbor Web relié au site (9 décembre 2026, styles-web.css) :
   - Navigateur, grand écran : la barre du haut est la pastille de verre forêt du site (onglets en ligne, pastille active qui glisse),
     l'accueil ouvre sur le bandeau forêt du site, avec la promesse, la question « Que veux-tu apprendre ? » et l'arbre de l'utilisateur.
   - L'arbre est tiré des vraies notions : une feuille par notion (12 au plus par sujet), légende = décompte réel.
   - La question mène à Explorer avec le sujet ; la carte du jour reste visible sans défiler.
   - Business « Voyez Arbor en action » : écran partagé (bandeau forêt à gauche, formulaire à droite).
   - Téléphone : rien de tout cela (barre d'onglets en bas, pas de bandeau). Mouvement réduit : aucune animation d'entrée.
   Lancer depuis la racine du dépôt :  node tests/web-site-shell.js   (Playwright requis). */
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
const subj = (id, t, n) => ({ id, title: t, color: '#3451D1', icon: 'atom', createdAt: 1, updatedAt: now, root: { id: id + 'root0', title: t, notes: '', explain: '', keyPoints: [], exercises: [], srs: null, status: 'todo', collapsed: false,
  children: Array.from({ length: n }, (_, i) => ({ id: `${id}n${String(i).padStart(4, '0')}`, title: `${t} ${i + 1}`, notes: 'Texte de la notion.', explain: '', keyPoints: [], exercises: [], srs: null, status: 'todo', collapsed: false, children: [] })) } });
// 3 sujets : 5, 14 (plafonné à 12 feuilles) et 3 notions → 20 feuilles
const STATE = { subjects: [subj('subjwebA0001', 'Physique', 5), subj('subjwebB0001', 'Histoire', 14), subj('subjwebC0001', 'Python', 3)],
  settings: { theme: 'light', mascot: false, newPerDay: 0, dailyGoal: 20 }, stats: { days: {}, calib: {} }, trophies: {}, xp: 0 };
const AUTH = { access_token: 'jeton-de-test', refresh_token: 'r', expires_at: now + 3600e3, email: 'test@example.org' };

async function open(browser, { w = 1440, h = 900, mobile = false, hash = '#/', signed = false, reduce = false } = {}) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, serviceWorkers: 'block', colorScheme: 'light', hasTouch: mobile, isMobile: mobile, reducedMotion: reduce ? 'reduce' : 'no-preference' });
  await ctx.route(/unpkg|fontshare|fonts\.(googleapis|gstatic)|cdnjs|jsdelivr|wikipedia|wikimedia/, (r) => r.fulfill({ status: 404, body: '' }));
  await ctx.route(/supabase\.co/, (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
  await ctx.addInitScript(([d, a]) => { if (!sessionStorage.getItem('s')) { sessionStorage.setItem('s', 1); localStorage.clear(); localStorage.setItem('arbor:v1', d); if (a) localStorage.setItem('arbor:auth', a);
    localStorage.setItem('arbor:journey', JSON.stringify({ workspace: 'student', done: true, studentDone: true })); localStorage.setItem('arbor:welcome', '{"how":"test"}'); localStorage.setItem('arbor:intro', '1'); } }, [JSON.stringify(STATE), signed ? JSON.stringify(AUTH) : '']);
  const page = await ctx.newPage(); const errs = []; page.on('pageerror', (e) => errs.push(e.message));
  await page.goto(`http://localhost:${server.address().port}/index.html${hash}`); await page.waitForTimeout(1400);
  return { ctx, page, errs };
}

(async () => {
  await new Promise((r) => server.listen(0, r));
  const browser = await chromium.launch();
  for (const w of [1440, 1100]) {
    const { ctx, page, errs } = await open(browser, { w, h: 900 });
    const r = await page.evaluate(() => {
      const tb = document.querySelector('.topbar').getBoundingClientRect(), cs = getComputedStyle(document.querySelector('.topbar'));
      const links = [...document.querySelectorAll('#spNav .sp-nav a')], cur = document.querySelector('#spNav .sp-nav a[aria-current]');
      const rows = new Set(links.map((a) => Math.round(a.getBoundingClientRect().top)));
      const ind = document.querySelector('#spNav .sp-ind'), ir = ind && ind.getBoundingClientRect(), cr = cur && cur.getBoundingClientRect();
      const band = document.querySelector('.w-band'), hero = document.querySelector('.today .b-hero');
      return { top: Math.round(tb.top), h: Math.round(tb.height), radius: parseFloat(cs.borderTopLeftRadius), links: links.length, rows: rows.size, titled: links.every((a) => a.title),
        ind: !!(ir && cr && Math.abs(ir.left - cr.left) < 3 && Math.abs(ir.width - cr.width) < 3 && getComputedStyle(ind).opacity === '1'),
        band: !!band && getComputedStyle(band).display !== 'none', claim: (document.querySelector('.w-claim') || {}).textContent || '',
        heroTop: hero ? Math.round(hero.getBoundingClientRect().top) : -1, vh: innerHeight, sw: document.documentElement.scrollWidth };
    });
    check(`S01 ${w}px : la barre du haut est une pastille posée en haut, comme sur le site`, r.top >= 8 && r.top <= 20 && r.h <= 70 && r.radius > 30, JSON.stringify(r));
    check(`S02 ${w}px : les huit espaces sont en ligne, chacun avec son nom en infobulle`, r.links === 8 && r.rows === 1 && r.titled, JSON.stringify(r));
    check(`S03 ${w}px : la pastille de l'espace ouvert est sous l'onglet actif`, r.ind, JSON.stringify(r));
    check(`S04 ${w}px : l'accueil ouvre sur le bandeau du site et sa promesse`, r.band && /Apprends n’importe quoi\. Garde-le\./.test(r.claim), r.claim);
    check(`S05 ${w}px : la carte du jour commence dans le premier écran`, r.heroTop > 0 && r.heroTop < r.vh, JSON.stringify(r));
    check(`S06 ${w}px : aucune largeur en trop`, r.sw <= w, String(r.sw));
    check(`S07 ${w}px sans erreur JavaScript`, !errs.length, errs.join(' | '));
    await ctx.close();
  }
  { // L'arbre : une feuille par notion réelle, la légende compte les mêmes feuilles
    const { ctx, page } = await open(browser);
    await page.waitForTimeout(1500);
    const t = await page.evaluate(() => {
      const leaves = document.querySelectorAll('.w-tree .wl'), legend = [...document.querySelectorAll('.w-legend b')].map((b) => Number(b.textContent));
      return { leaves: leaves.length, sum: legend.reduce((a, b) => a + b, 0), label: document.querySelector('.w-tree').getAttribute('aria-label'), branches: document.querySelectorAll('.w-tree .wb').length };
    });
    check('S08 l\'arbre a une branche par sujet et une feuille par notion (12 au plus par sujet)', t.branches === 3 && t.leaves === 20, JSON.stringify(t));
    check('S09 la légende et la description lue compte les mêmes notions que les feuilles', t.sum === 20 && /20 notions/.test(t.label), JSON.stringify(t));
    // La question mène à Explorer avec le sujet
    await page.fill('#wAskQ', 'Les fractions'); await page.press('#wAskQ', 'Enter'); await page.waitForTimeout(500);
    const h = await page.evaluate(() => decodeURIComponent(location.hash));
    check('S10 « Que veux-tu apprendre ? » ouvre Explorer avec le sujet', h === '#/explorer/Les fractions', h);
    await page.evaluate(() => { location.hash = '#/'; }); await page.waitForTimeout(500);
    await page.click('.w-chips button:nth-child(2)'); await page.waitForTimeout(400);
    check('S11 une suggestion ouvre Explorer avec ce sujet', (await page.evaluate(() => decodeURIComponent(location.hash))) === '#/explorer/Les fractions');
    // Un espace : bandeau forêt en tête
    await page.evaluate(() => { location.hash = '#/pratiquer'; }); await page.waitForTimeout(700);
    const sp = await page.evaluate(() => { const hd = document.querySelector('.d2-head'); const h1 = hd && hd.querySelector('h1'); return { color: h1 ? getComputedStyle(h1).color : '', bg: hd ? getComputedStyle(hd, '::before').backgroundImage : '' }; });
    check('S12 les espaces ouvrent sur un bandeau forêt, titre en crème', /244, 241, 234/.test(sp.color) && /gradient/.test(sp.bg), JSON.stringify(sp).slice(0, 160));
    await ctx.close();
  }
  { // Mouvement réduit : aucune animation d'entrée
    const { ctx, page } = await open(browser, { reduce: true });
    const a = await page.evaluate(() => [...document.querySelectorAll('.w-band *')].filter((e) => getComputedStyle(e).animationName !== 'none').length);
    check('S13 mouvement réduit : rien ne s\'anime dans le bandeau', a === 0, String(a));
    await ctx.close();
  }
  { // Téléphone : la barre d'onglets du bas, pas de bandeau
    const { ctx, page, errs } = await open(browser, { w: 390, h: 844, mobile: true });
    const m = await page.evaluate(() => ({ band: getComputedStyle(document.querySelector('.w-band')).display, nav: getComputedStyle(document.querySelector('.bottom-nav')).display, sw: document.documentElement.scrollWidth }));
    check('S14 téléphone : pas de bandeau, la barre d\'onglets du bas reste', m.band === 'none' && m.nav !== 'none' && m.sw <= 390, JSON.stringify(m));
    check('S15 téléphone sans erreur JavaScript', !errs.length, errs.join(' | '));
    await ctx.close();
  }
  { // Business : écran partagé
    const { ctx, page, errs } = await open(browser, { signed: true, hash: '#/org/nouvelle' });
    await page.waitForSelector('#dcForm', { timeout: 8000 });
    const b = await page.evaluate(() => { const h1 = document.querySelector('.obz.dc h1').getBoundingClientRect(), f = document.querySelector('#dcForm').getBoundingClientRect(), go = document.querySelector('#dcGo').getBoundingClientRect();
      return { h1Right: Math.round(h1.right), formLeft: Math.round(f.left), mid: innerWidth / 2, goVisible: go.bottom <= innerHeight, color: getComputedStyle(document.querySelector('.obz.dc h1')).color, sw: document.documentElement.scrollWidth }; });
    check('S16 Business : la promesse à gauche sur le bandeau, le formulaire à droite, le bouton visible', b.h1Right <= b.mid && b.formLeft >= b.mid && b.goVisible && /244, 241, 234/.test(b.color) && b.sw <= 1440, JSON.stringify(b));
    check('S17 Business sans erreur JavaScript', !errs.length, errs.join(' | '));
    await ctx.close();
  }
  await browser.close(); server.close();
  console.log(failed ? `\n${failed} échec(s)` : '\nTout est vert.');
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
