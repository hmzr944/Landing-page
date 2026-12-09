/* « Ton arbre » en 3D dans Ma connaissance (js/tree3d-app.js) :
   - la vue Plan reste affichée par défaut ; Three.js n'est demandé qu'au clic sur « Vue 3D » ;
   - la scène est dessinée (pixels non vides) à partir des vraies notions, la feuille survolée est nommée avec son état réel ;
   - « Plan » libère la scène ; mouvement réduit : l'arbre est déjà grand, sans animation ;
   - disposition : un chapitre = une branche, au plus 10 feuilles, états m / f / d tirés de Mastery.
   Lancer depuis la racine du dépôt :  node tests/tree3d-app.js   (Playwright requis). */
const http = require('http');
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const ROOT = path.join(__dirname, '..');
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
  const browser = await chromium.launch();
  for (const [w, h, motion] of [[1440, 900, 'no-preference'], [390, 844, 'reduce']]) {
    const label = `[${w}${motion === 'reduce' ? ', mouvement réduit' : ''}]`;
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, serviceWorkers: 'block', reducedMotion: motion });
    await ctx.addInitScript(([d]) => { if (!sessionStorage.getItem('s')) { sessionStorage.setItem('s', 1); localStorage.clear(); localStorage.setItem('arbor:v1', d); localStorage.setItem('arbor:journey', JSON.stringify({ workspace: 'student', done: true, studentDone: true })); localStorage.setItem('arbor:welcome', '{"how":"test"}'); localStorage.setItem('arbor:intro', '1'); } }, [JSON.stringify(state('dark'))]);
    const page = await ctx.newPage(); const errs = []; page.on('pageerror', (e) => errs.push(e.message));
    const three = []; page.on('request', (r) => { if (/three\.module|tree3d/.test(r.url())) three.push(r.url()); });
    await page.goto(`http://localhost:${server.address().port}/index.html#/connaissance`); await page.waitForTimeout(1500);
    check(`${label} la vue Plan est affichée par défaut, sans charger Three.js`, await page.locator('.kt-scroll svg').isVisible() && !three.length, three.join(', '));
    await page.click('.kt-view [data-kt="3d"]');
    await page.waitForSelector('.kt-3d canvas', { timeout: 15000 });
    await page.waitForTimeout(motion === 'reduce' ? 400 : 2000);
    check(`${label} « Vue 3D » charge la scène à la demande`, three.length >= 2 && await page.locator('.kt-3d').isVisible() && await page.locator('.kt-scroll').isHidden());
    // la toile ne garde pas son image (preserveDrawingBuffer) : on lit une capture du cadre, et on compte les pixels éloignés du fond
    const shot = (await page.locator('.kt-3d').screenshot()).toString('base64');
    const px = await page.evaluate(async (b64) => { const im = new Image(); im.src = `data:image/png;base64,${b64}`; await im.decode(); const o = document.createElement('canvas'); o.width = 96; o.height = 96; const x = o.getContext('2d'); x.drawImage(im, 0, 0, 96, 96); const d = x.getImageData(0, 0, 96, 96).data; const r0 = d[0], g0 = d[1], b0 = d[2]; let n = 0; for (let i = 0; i < d.length; i += 4) if (Math.abs(d[i] - r0) + Math.abs(d[i + 1] - g0) + Math.abs(d[i + 2] - b0) > 60) n++; return n; }, shot);
    check(`${label} l'arbre est dessiné`, px > 60, `${px} pixels`);
    await page.locator('.kt-3d').scrollIntoViewIfNeeded(); await page.waitForTimeout(300); // l'en-tête forêt du site pousse la scène sous le pli
    const bx = await page.locator('.kt-3d').boundingBox(); let tip = null;
    // balayage plus fin au centre : la scène occupe toute la largeur du contenu (≈ 1230 px), l'arbre reste au milieu
    for (let i = 0; i < 720 && !tip; i++) { await page.mouse.move(bx.x + bx.width * (0.2 + 0.6 * (i % 36) / 36), bx.y + bx.height * (0.1 + Math.floor(i / 36) / 25)); if (await page.locator('.kt-3d .t3-tip.on').count()) tip = await page.locator('.kt-3d .t3-tip').textContent(); }
    if (w > 900) check(`${label} survoler une feuille nomme une vraie notion et son état mesuré`, !!tip && /(Osmose|Mitose)/.test(tip) && /(fragile|maîtrisée|en cours)/.test(tip), tip || 'aucune feuille trouvée');
    const ttip = await page.evaluate(() => { const b = document.querySelector('.kt-3d').getBoundingClientRect(), t = document.querySelector('.kt-3d .t3-tip').getBoundingClientRect(); return t.width === 0 || (t.right <= b.right + 1 && t.left >= b.left - 13); });
    check(`${label} l'infobulle reste dans le cadre`, ttip);
    await page.click('.kt-keys [data-s="f"]');
    check(`${label} les pastilles d'état sont des boutons à état`, await page.getAttribute('.kt-keys [data-s="f"]', 'aria-pressed') === 'true');
    await page.click('.kt-view [data-kt="plan"]'); await page.waitForTimeout(200);
    check(`${label} « Plan » revient au SVG et libère la scène`, await page.locator('.kt-scroll svg').isVisible() && !(await page.locator('.kt-3d canvas').count()));
    check(`${label} aucune erreur dans la console`, !errs.length, errs.join(' | '));
    await ctx.close();
  }
  // disposition : fonction pure, dans le navigateur (module ES)
  const ctx = await browser.newContext(); const page = await ctx.newPage();
  await page.goto(`http://localhost:${server.address().port}/icons/icon-192.png`);
  const L = await page.evaluate(async () => { const m = await import('/js/tree3d-app.js');
    const ns = (k, st) => Array.from({ length: k }, (_, i) => ({ id: `n${i}`, title: `N${i}`, state: st[i % st.length] }));
    const d = m.layout(Array.from({ length: 8 }, (_, i) => ({ title: `C${i}`, ns: ns(14, ['mastered', 'exercised', 'fragile', 'due', 'memorized', 'new']) })));
    return { ch: d.chapters.length, maxN: Math.max(...d.chapters.map((c) => c.notions.length)), kinds: d.chapters[0].notions.slice(0, 6).map((n) => n[1]).join(''), ids: d.chapters[0].notions.every((n) => n[2]) }; });
  check('disposition : au plus 6 branches, 10 feuilles par branche', L.ch === 6 && L.maxN === 10, JSON.stringify(L));
  check('disposition : états réels (maîtrisée/exercée → m, fragile/à réviser → f, autres → d) et identifiant de notion', L.kinds === 'mmffdd' && L.ids, L.kinds);
  await ctx.close();
  await browser.close(); server.close();
  console.log(failed ? `\n${failed} échec(s)` : '\nTout est vert.');
  process.exit(failed ? 1 : 0);
})();
