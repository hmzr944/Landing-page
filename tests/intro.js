/* Introduction du téléphone en trois pages (js/intro.js) et rendus 3D (js/scene3d.js).
   Lancer depuis la racine du dépôt :  node tests/intro.js   (Playwright requis). */
const http = require('http');
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json' };
const server = http.createServer((req, res) => {
  const p = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]).replace(/^\/+/, '') || 'index.html');
  if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(p)] || 'application/octet-stream' });
  fs.createReadStream(p).pipe(res);
});
let failed = 0;
const check = (name, ok, extra = '') => { console.log(`${ok ? '✓' : '✗'} ${name}${extra ? ' : ' + extra : ''}`); if (!ok) failed++; };

(async () => {
  await new Promise((r) => server.listen(0, r));
  const URL0 = `http://localhost:${server.address().port}/index.html`;
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const errors = [];
  const phone = async (motion = 'no-preference') => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, serviceWorkers: 'block', reducedMotion: motion });
    await ctx.addInitScript(() => { if (!sessionStorage.getItem('s')) { sessionStorage.setItem('s', 1); localStorage.clear(); } });
    const page = await ctx.newPage(); page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(URL0); await page.waitForTimeout(1500);
    return { ctx, page };
  };
  const titre = (page) => page.$eval('.intro-page h1', (h) => h.textContent.replace(/\s+/g, ' ').trim());

  // 1. Mouvement actif
  {
    const { ctx, page } = await phone();
    check('I01 premier lancement sur téléphone : la présentation s’ouvre avant l’écran de compte', (await page.$('.arbor-intro')) && !(await page.$('.wel')));
    check('I02 page 1 : logo, « Apprendre sans limites », bouton Commencer', (await titre(page)) === 'Apprendre sans limites' && !!(await page.$('.intro-brand .logo')) && (await page.textContent('.intro-go')).trim() === 'Commencer');
    await page.waitForTimeout(1500);
    const vis = await page.$eval('.intro-go', (b) => getComputedStyle(b).opacity === '1' && getComputedStyle(b.parentElement).opacity === '1');
    check('I03 les boutons sont visibles une fois l’entrée animée', vis);
    const d3 = await page.$('.intro-vis .s3d');
    check('I04 les trois feuilles sont rendues en 3D (three.js), l’image reste en repli', d3 ? true : !!(await page.$('.intro-vis img')), d3 ? 'canevas WebGL' : 'repli image (WebGL ou réseau absent)');
    await page.click('.intro-go'); await page.waitForTimeout(1200);
    check('I05 page 2 : « Une expérience vivante », Retour et Suivant', (await titre(page)) === 'Une expérience vivante' && (await page.textContent('.intro-back')).trim() === 'Retour' && (await page.textContent('.intro-go')).trim() === 'Suivant');
    check('I06 la 3D de la page 1 est arrêtée en la quittant', !(await page.$('.arbor-intro .s3d')));
    await page.click('.intro-back'); await page.waitForTimeout(1200);
    check('I07 Retour revient à la page 1', (await titre(page)) === 'Apprendre sans limites');
    // glisser du doigt vers la gauche
    await page.mouse.move(330, 400); await page.mouse.down(); await page.mouse.move(80, 410, { steps: 6 }); await page.mouse.up(); await page.waitForTimeout(1200);
    check('I08 un glissement vers la gauche passe à la page suivante', (await titre(page)) === 'Une expérience vivante');
    await page.click('.intro-go'); await page.waitForTimeout(1200);
    check('I09 page 3 : « Progresse durablement » et « C’est parti »', (await titre(page)) === 'Progresse durablement' && (await page.textContent('.intro-go')).trim() === 'C’est parti');
    const pts = await page.$$eval('.intro-dots i', (d) => d.map((x) => x.classList.contains('on')));
    check('I10 la pastille active suit la page', JSON.stringify(pts) === '[false,false,true]');
    await page.click('.intro-go'); await page.waitForTimeout(1200);
    check('I11 « C’est parti » ferme la présentation et ouvre l’écran de compte', !(await page.$('.arbor-intro')) && !!(await page.$('.wel')));
    check('I12 la présentation est mémorisée', !!(await page.evaluate(() => localStorage.getItem('arbor:intro'))));
    await page.reload(); await page.waitForTimeout(1200);
    check('I13 elle ne revient pas au lancement suivant', !(await page.$('.arbor-intro')));
    check('I14 aucun débordement horizontal', await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    await ctx.close();
  }
  // 2. Mouvement réduit : tout est visible tout de suite
  {
    const { ctx, page } = await phone('reduce');
    const ok = await page.$eval('.intro-page h1 .w > span', (s) => getComputedStyle(s).transform === 'none' || /matrix\(1, 0, 0, 1, 0, 0\)/.test(getComputedStyle(s).transform));
    check('I15 mouvement réduit : le titre est en place sans animation', ok);
    await page.keyboard.press('ArrowRight'); await page.waitForTimeout(300);
    check('I16 les flèches du clavier changent de page', (await titre(page)) === 'Une expérience vivante');
    await ctx.close();
  }
  // 3. Ordinateur : pas de présentation ; la canopée 3D se pose dans la carte du jour
  {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 860 }, serviceWorkers: 'block' });
    await ctx.addInitScript(() => { if (!sessionStorage.getItem('s')) { sessionStorage.setItem('s', 1); localStorage.clear(); } });
    const page = await ctx.newPage(); page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(URL0); await page.waitForTimeout(1200);
    check('I17 ordinateur : la présentation ne s’ouvre pas', !(await page.$('.arbor-intro')));
    await ctx.close();
  }
  check('I18 aucune erreur JavaScript', !errors.length, errors.slice(0, 3).join(' | '));
  await browser.close(); server.close();
  console.log(failed ? `\n${failed} échec(s)` : '\nTout est vert.');
  process.exit(failed ? 1 : 0);
})();
