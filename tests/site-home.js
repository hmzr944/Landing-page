/* Accueil du site, directions v2 (site/home.css, site/home.js, site/seed3d.js).
   - Aucune largeur qui déborde, du téléphone au grand écran ; le hero tient sans zoom (texte lisible).
   - La graine : le texte change avec le défilement, les légendes apparaissent vers la fin.
   - Aucun lien vide (href="#") dans les nouvelles sections.
   - Mouvement réduit : la pousse du hero est déjà sortie.
   Lancer depuis la racine du dépôt :  node tests/site-home.js   (Playwright requis). */
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '..');
const T = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp' };
const server = http.createServer((q, r) => {
  const p = path.join(ROOT, decodeURIComponent(q.url.split('?')[0]));
  if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.writeHead(404); r.end(); return; }
  r.writeHead(200, { 'Content-Type': T[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(r);
});
let failed = 0;
const check = (n, ok, x = '') => { console.log(`${ok ? '✓' : '✗'} ${n}${x ? ' : ' + x : ''}`); if (!ok) failed++; };
(async () => {
  await new Promise((r) => server.listen(0, r));
  const URL0 = `http://localhost:${server.address().port}/site/index.html`;
  const b = await chromium.launch();
  for (const [w, h] of [[390, 844], [768, 1024], [1366, 768], [1920, 1080]]) {
    const ctx = await b.newContext({ viewport: { width: w, height: h } }); const p = await ctx.newPage();
    const errs = []; p.on('pageerror', (e) => errs.push(e.message));
    await p.goto(URL0); await p.waitForTimeout(800);
    const m = await p.evaluate(() => ({ sw: document.documentElement.scrollWidth, fs: parseFloat(getComputedStyle(document.querySelector('.h2-copy h1')).fontSize),
      lead: parseFloat(getComputedStyle(document.querySelector('.h2-lead')).fontSize), zoom: getComputedStyle(document.body).zoom }));
    check(`${w} px : pas de débordement horizontal`, m.sw <= w, `${m.sw}`);
    check(`${w} px : titre et texte lisibles (titre ≥ 40 px, texte ≥ 16 px)`, m.fs >= 40 && m.lead >= 16, `${m.fs} / ${m.lead}`);
    // la graine : début, milieu, fin
    const at = async (k) => { await p.evaluate((k) => { const s = document.getElementById('graine'); scrollTo(0, s.offsetTop + k * (s.offsetHeight - innerHeight)); }, k); await p.waitForTimeout(450);
      return p.evaluate(() => ({ i: [...document.querySelectorAll('.h2-step')].findIndex((s) => s.classList.contains('on')), caps: document.querySelector('.h2-caps').classList.contains('on') })); };
    const a = await at(0.1), c = await at(0.95);
    check(`${w} px : la graine suit le défilement (étape 1 puis 3, légendes à la fin)`, a.i === 0 && !a.caps && c.i === 2 && c.caps, JSON.stringify([a, c]));
    check(`${w} px : aucune erreur JS`, !errs.length, errs.join(' | '));
    await ctx.close();
  }
  {
    const ctx = await b.newContext({ viewport: { width: 1366, height: 768 } }); const p = await ctx.newPage(); await p.goto(URL0);
    const empty = await p.evaluate(() => [...document.querySelectorAll('[class^="h2-"] a')].filter((a) => !a.getAttribute('href') || a.getAttribute('href') === '#').length);
    check('Nouvelles sections : aucun lien vide', empty === 0, `${empty}`);
    await ctx.close();
  }
  {
    const ctx = await b.newContext({ viewport: { width: 1366, height: 768 }, reducedMotion: 'reduce' }); const p = await ctx.newPage(); await p.goto(URL0); await p.waitForTimeout(300);
    const pos = await p.evaluate(() => document.getElementById('hSprite').style.backgroundPosition);
    check('Mouvement réduit : la pousse du hero est déjà sortie', pos && pos !== '0% 0%', pos);
    await ctx.close();
  }
  await b.close(); server.close();
  console.log(failed ? `\n${failed} échec(s)` : '\nTous les tests passent'); process.exit(failed ? 1 : 0);
})();
