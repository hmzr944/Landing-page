/* Arbor V2 : trois espaces, une action, trois faits distincts, leçon, téléphone, accessibilité, retour à l'interface précédente.
   Lancer depuis la racine du dépôt :  node tests/v2.js   (Playwright requis). */
const http = require('http');
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2' };
const server = http.createServer((req, res) => {
  const p = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]).replace(/^\/+/, '') || 'index.html');
  if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(res);
});
let failed = 0;
const check = (n, ok, x = '') => { console.log(`${ok ? '✓' : '✗'} ${n}${!ok && x !== '' ? ' : ' + x : ''}`); if (!ok) failed++; };

/* Données d'essai : une notion prouvée, une appliquée sans rappel espacé, une due, une seulement lue, deux jamais ouvertes */
const J = 864e5, now = Date.now(), jour = (t) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
let k = 0;
const n = (title, x = {}) => ({ id: `n${String(++k).padStart(10, '0')}`, title, notes: `${title} : une notion du cours.`, explain: '', keyPoints: [`${title} : l’idée`], exercises: [], srs: null, status: 'todo', collapsed: false, children: [], ...x });
const srs = (s, last, due) => ({ s, d: 5, last: now - last * J, due: now + due * J, reps: 4, lapses: 0, lastG: 3 });
const prouvee = n('Membrane', { srs: srs(40, 3, 30), ev: { n: 6, ok: 6, recall: [jour(now - 30 * J), jour(now - 9 * J)], app: [jour(now - 9 * J)], app4: [], tr: [jour(now - 8 * J)], tr4: [], mis: [], lastOkAt: now - 3 * J } });
const appliquee = n('Mitochondrie', { srs: srs(9, 2, 6), ev: { n: 3, ok: 3, recall: [jour(now - 2 * J)], app: [jour(now - 2 * J)], app4: [], tr: [], tr4: [], mis: [], lastOkAt: now - 2 * J } });
const due = n('Fermentation', { srs: srs(4, 6, -2) });
const lue = n('ATP', { lessonDone: true });
const root = n('Biologie', { notes: '', keyPoints: [], children: [n('Cellule', { notes: '', keyPoints: [], children: [prouvee, appliquee, due] }), n('Énergie', { notes: '', keyPoints: [], children: [lue, n('Mitose'), n('Méiose')] })] });
const etat = (subjects, theme = 'light') => JSON.stringify({ subjects, settings: { theme, mascot: true }, stats: { days: {}, calib: {} }, trophies: {}, xp: 0, profile: { done: true, how: 'skip', at: 1 } });
const SUJET = { id: 'subjbio0001', title: 'Biologie', color: '#0E8F68', icon: 'plant', createdAt: 1, updatedAt: now, root };
const ROUTES = ['#/', '#/cours', '#/progression', '#/explorer', '#/studio', '#/pratiquer', '#/connaissance', '#/compagnon', '#/methode', '#/mesure', '#/trophees', '#/abonnement', '#/reviser', '#/apprendre/demo', `#/s/subjbio0001/${root.id}/fiche`, `#/s/subjbio0001/${due.id}/fiche`, `#/s/subjbio0001/${root.id}/carte`, `#/s/subjbio0001/${root.id}/revision`];

(async () => {
  await new Promise((r) => server.listen(0, r));
  const URL0 = `http://localhost:${server.address().port}/index.html`;
  const browser = await chromium.launch();
  const erreurs = [], dehors = new Set();
  async function ouvrir({ w = 1440, h = 900, theme = 'light', subjects = [SUJET], q = '', motion = 'reduce' } = {}) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, isMobile: w < 900, hasTouch: w < 900, serviceWorkers: 'block', reducedMotion: motion });
    await ctx.addInitScript((d) => { if (sessionStorage.getItem('s')) return; sessionStorage.setItem('s', '1'); localStorage.setItem('arbor:v1', d); localStorage.setItem('arbor:welcome', '{"how":"t"}'); localStorage.setItem('arbor:intro', '1'); }, etat(subjects, theme));
    await ctx.route(/supabase\.co/, (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
    const page = await ctx.newPage(); page.setDefaultTimeout(5000);
    page.on('pageerror', (e) => erreurs.push(`${w} ${page.url().split('#')[1]} ${e.message}`));
    page.on('request', (r) => { const u = new URL(r.url()); if (!/localhost|supabase\.co/.test(u.host) && u.protocol !== 'data:' && u.protocol !== 'blob:') dehors.add(u.host); });
    await page.goto(URL0 + q); await page.waitForTimeout(400);
    return { ctx, page, aller: async (r) => { await page.evaluate((x) => { location.hash = x; }, r); await page.waitForTimeout(220); } };
  }

  await Promise.all([
    (async () => { // Ordinateur
      const { ctx, page, aller } = await ouvrir();
      check('V01 la V2 est active par défaut et n’appelle aucun serveur de polices', await page.evaluate(() => document.documentElement.classList.contains('v2')) && ![...dehors].some((h) => /fontshare|googleapis|gstatic/.test(h)), [...dehors].join(' '));
      check('V02 la police embarquée est chargée', await page.evaluate(async () => { await document.fonts.ready; return document.fonts.check('600 16px "Schibsted Grotesk"') && getComputedStyle(document.body).fontFamily.includes('Schibsted'); }));
      const nav = await page.locator('#spNav .a-nav a > span').allTextContents();
      check('V03 trois espaces, puis la recherche', nav.join('|') === 'Aujourd’hui|Mon programme|Mes progrès|Chercher dans mes cours', nav.join('|'));
      check('V04 Aujourd’hui : une seule action principale, tirée de ce qui est dû', await page.locator('.a-action .btn:not(.ghost)').count() === 1 && /1 révision/.test(await page.textContent('.a-action h1')) && /Fermentation/.test(await page.textContent('.a-action')), await page.textContent('.a-action'));
      const traits = await page.locator('.a-action .a-arbre .fe').count();
      check('V05 l’arbre vient des données : une feuille par notion', traits === 6, String(traits));
      await page.click('.a-action .btn:not(.ghost)'); await page.waitForTimeout(250);
      check('V06 l’action lance vraiment la révision', /#\/reviser/.test(page.url()) && await page.locator('.study-card').count() === 1);
      await aller('#/cours');
      check('V07 Mon programme : la liste mène au programme', await page.locator('.a-programmes li').count() === 1);
      await page.click('.a-programmes h2 a'); await page.waitForTimeout(250);
      const som = await page.locator('.a-chap li .sub-card').allTextContents();
      check('V08 sommaire : chaque notion et son état en un mot', som.length === 6 && /Membrane.*Retenue/.test(som[0].replace(/\s+/g, ' ')) && /À découvrir/.test(som[4]), som.join(' | ').replace(/\s+/g, ' '));
      await aller('#/progression');
      const nb = async (f) => (await page.textContent(`[data-fait="${f}"] dd b`)).trim();
      check('V09 trois faits distincts : comprises 2, appliquées 2, retenue 1', await nb('comprise') === '2' && await nb('appliquee') === '2' && await nb('retenue') === '1', `${await nb('comprise')} ${await nb('appliquee')} ${await nb('retenue')}`);
      const ligne = await page.evaluate(() => [...document.querySelectorAll('.a-tab tbody tr')].filter((r) => /ATP/.test(r.textContent)).map((r) => r.querySelectorAll('td.oui').length)[0]);
      check('V10 une leçon seulement terminée ne compte pour aucun des trois faits', ligne === 0, String(ligne));
      const liens = new Set();
      for (const r of ['#/', '#/cours', '#/progression', '#/pratiquer', '#/explorer']) { await aller(r); (await page.locator('a[href^="#/"]').evaluateAll((a) => a.map((x) => x.getAttribute('href')))).forEach((x) => liens.add(x)); }
      const perdus = ['#/explorer', '#/studio', '#/pratiquer', '#/connaissance', '#/compagnon', '#/methode', '#/mesure', '#/trophees'].filter((r) => ![...liens].some((l) => l.startsWith(r)));
      check('V11 aucun ancien espace n’est orphelin : chacun a un lien', !perdus.length, perdus.join(' '));
      await aller('#/'); await page.keyboard.press('Tab');
      const f = await page.evaluate(() => { const c = getComputedStyle(document.activeElement); return `${c.outlineStyle} ${c.outlineWidth}`; });
      check('V12 le focus au clavier se voit', f === 'solid 2px', f);
      await ctx.close();
    })(),
    (async () => { // Leçon
      const { ctx, page, aller } = await ouvrir({ w: 390, h: 844 });
      await aller('#/apprendre/demo');
      check('V13 leçon sur téléphone : rien d’autre à l’écran, la croix ramène', !(await page.isVisible('.bottom-nav')) && !(await page.isVisible('.topbar')) && await page.isVisible('.al-t a'));
      check('V14 la démonstration dit qu’elle n’enregistre rien', /Rien n’est enregistré/.test(await page.textContent('.al-n')));
      await page.getByRole('button', { name: 'Je découvre' }).click(); await page.waitForTimeout(150);
      const lire = () => page.textContent('.vis-levier figcaption');
      const a = await lire(); await page.locator('#visL').evaluate((r) => { r.value = 100; r.dispatchEvent(new Event('input')); }); const b = await lire();
      check('V15 visuel du levier : la relation est juste (40 cm : 20 kg ; au milieu : aucun gain)', /20 kg/.test(a) && /autant/.test(b), `${a} / ${b}`);
      await page.locator('.learn-stage .btn').last().click(); await page.waitForTimeout(150);
      check('V16 l’exemple résolu se lit en étapes', await page.locator('ol.a-etapes li').count() === 4);
      await page.locator('.learn-stage .btn').last().click(); await page.waitForTimeout(150);
      await page.locator('.learn-choice').first().click(); await page.waitForTimeout(150);
      check('V17 une réponse reçoit une explication, puis la suite', await page.locator('.learn-fb').count() === 1 && await page.locator('.learn-fb .btn').isVisible());
      await page.click('.al-t a'); await page.waitForTimeout(250);
      check('V18 en quittant la leçon, la navigation revient', await page.isVisible('.bottom-nav'));
      const onglets = await page.locator('.bottom-nav > :is(a, button):visible span').allTextContents();
      check('V19 téléphone : quatre entrées, puis le bouton « + »', onglets.join('|') === 'Aujourd’hui|Programme|Progrès|Plus|Apprendre', onglets.join('|'));
      await page.click('#bnMore'); await page.waitForTimeout(150);
      check('V20 « Plus » donne les autres espaces', await page.locator('#mGrid a').count() === 5);
      await page.keyboard.press('Escape'); await page.waitForTimeout(100);
      await aller(`#/s/subjbio0001/${due.id}/fiche`); await page.click('#toggleTree'); await page.waitForTimeout(100);
      const t = await page.locator('#treePane').boundingBox();
      check('V21 le plan du programme s’ouvre en tiroir, sur toute la hauteur', t && t.x === 0 && t.y === 0 && t.height === 844, JSON.stringify(t));
      await ctx.close();
    })(),
    ...[[1440, 900, 'light'], [1280, 800, 'dark'], [768, 1024, 'light'], [390, 844, 'dark'], [375, 812, 'light']].map(async ([w, h, theme]) => { // Toutes les routes
      const { ctx, page, aller } = await ouvrir({ w, h, theme }); const large = [], petits = [], pales = [];
      for (const r of ROUTES) {
        await aller(r);
        const o = await page.evaluate((tel) => {
          const lum = (c) => { const v = c.map((x) => { x /= 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; };
          const rgb = (s) => { const m = s.match(/^rgba?\((\d+), (\d+), (\d+)(?:, ([\d.]+))?\)$/); return m ? [+m[1], +m[2], +m[3], m[4] === undefined ? 1 : +m[4]] : null; };
          const fond = (e) => { for (; e; e = e.parentElement) { const s = getComputedStyle(e); if (s.backgroundImage !== 'none') return null; const c = rgb(s.backgroundColor); if (!c) return null; if (c[3] === 1) return c; if (c[3] > 0) return null; } return null; };
          const pales = new Set();
          for (const e of document.querySelectorAll('#app *, .topbar *, .bottom-nav *')) {
            if (![...e.childNodes].some((x) => x.nodeType === 3 && x.data.trim()) || e.closest('svg, .sr-only, .medal, [disabled], .off, .kt-card canvas')) continue;
            const b = e.getBoundingClientRect(), s = getComputedStyle(e); if (!b.width || b.width < 2 || s.visibility === 'hidden' || +s.opacity < 1) continue;
            const c = rgb(s.color), f = fond(e); if (!c || !f || c[3] < 1) continue;
            const [x, y] = [lum(c), lum(f)].sort((p, q) => q - p), k2 = (x + 0.05) / (y + 0.05), gros = parseFloat(s.fontSize) >= 24;
            if (k2 < (gros ? 3 : 4.5)) pales.add(`${e.tagName}.${String(e.className).slice(0, 24)} ${k2.toFixed(2)}`);
          }
          const champs = !tel ? [] : [...document.querySelectorAll('#app :is(input, select, textarea)')].filter((e) => e.offsetWidth && !/checkbox|radio|range|file|color/.test(e.type) && parseFloat(getComputedStyle(e).fontSize) < 16).map((e) => e.id || e.className);
          return { d: document.documentElement.scrollWidth - innerWidth, champs, pales: [...pales] };
        }, w < 900);
        if (o.d > 1) large.push(`${r} +${o.d}`); o.champs.forEach((c) => petits.push(`${r} ${c}`)); o.pales.forEach((c) => pales.push(`${r} ${c}`));
      }
      check(`V22 ${w} ${theme} : aucun débordement horizontal sur ${ROUTES.length} écrans`, !large.length, large.join(' ; '));
      if (w < 900) check(`V23 ${w} : champs d’au moins 16 px (pas de zoom automatique sur iPhone)`, !petits.length, petits.join(' ; '));
      check(`V24 ${w} ${theme} : textes lisibles (contraste 4,5, ou 3 pour les grands titres)`, !pales.length, [...new Set(pales)].slice(0, 12).join(' ; '));
      await ctx.close();
    }),
    (async () => { // Premier jour, mouvement réduit, retour à l'interface précédente
      const vide = await ouvrir({ subjects: [] });
      check('V25 sans programme : une question, un champ, pas de tableau vide', /Que veux-tu apprendre/.test(await vide.page.textContent('.a-vide h1')) && await vide.page.locator('.a-vide input').count() === 1 && await vide.page.locator('.a-arbre').count() === 0);
      await vide.ctx.close();
      const calme = await ouvrir();
      const m = await calme.page.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running' && a.effect.getComputedTiming().duration > 1).map((a) => a.animationName || a.transitionProperty));
      check('V26 mouvement réduit : rien ne bouge à l’arrivée', !m.length, m.join(' '));
      await calme.ctx.close();
      const old = await ouvrir({ q: '?flags=-v2' });
      check('V27 ?flags=-v2 rend l’interface précédente', await old.page.evaluate(() => !document.documentElement.classList.contains('v2') && document.querySelectorAll('#spNav .sp-nav a').length >= 8 && !document.querySelector('.a-jour')));
      await old.ctx.close();
      // Téléphone réglé sur « Automatique » dans un appareil en mode sombre : rien ne pose data-theme, les règles sombres doivent suivre quand même
      const nuit = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, colorScheme: 'dark', reducedMotion: 'reduce', serviceWorkers: 'block' });
      await nuit.route(/supabase\.co/, (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
      const np = await nuit.newPage(); await np.goto(URL0); await np.waitForSelector('.arbor-intro'); const mauvais = [];
      for (let k = 0; k < 3; k++) {
        mauvais.push(...await np.evaluate(() => {
          const L = (c) => { const v = c.map((x) => { x /= 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; };
          const rgb = (t) => [...t.matchAll(/rgba?\((\d+), (\d+), (\d+)/g)].map((m) => m.slice(1, 4).map(Number)), el = document.querySelector('.arbor-intro'), fonds = rgb(getComputedStyle(el).background);
          const r = (a, b) => { const [x, y] = [L(a), L(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
          return [...el.querySelectorAll('h1, .intro-page p, .intro-brand b, .intro-link, .btn')].filter((e) => { const st = getComputedStyle(e), bg = e.classList.contains('intro-go') ? rgb(st.backgroundColor) : fonds; return !bg.length || bg.some((f) => r(rgb(st.color)[0], f) < 4.5); }).map((e) => e.textContent.trim());
        }));
        if (k < 2) { await np.click('.intro-go'); await np.waitForTimeout(300); }
      }
      check('V33 téléphone en mode sombre : les trois pages de l’introduction se lisent (contraste 4,5)', !mauvais.length, mauvais.join(' ; '));
      await nuit.close();
      const pj = await ouvrir({ w: 390, h: 844 });
      check('V34 la pastille ne compte que les révisions dues', (await pj.page.textContent('.bottom-nav .due-count')) === '1', await pj.page.textContent('.bottom-nav .due-count'));
      const fonds = [], dep = [];
      for (const r of ['#/', '#/cours', '#/progression', '#/pratiquer', '#/trophees']) {
        await pj.aller(r);
        fonds.push(await pj.page.evaluate(() => { const b = getComputedStyle(document.body), av = getComputedStyle(document.body, '::before'); return `${getComputedStyle(document.documentElement).backgroundColor} ${b.backgroundImage} ${av.content === 'none' ? 'none' : av.backgroundImage} ${document.querySelectorAll('.a-paysage').length}`; }));
      }
      check('V35 fond uni : aucun motif ni dégradé, le même sur tous les écrans', new Set(fonds).size === 1 && !/gradient|url/.test(fonds[0]) && / 0$/.test(fonds[0]), fonds.join(' | '));
      const css = ['styles.css', 'styles-v2.css', 'styles-v3.css', 'styles-web.css', 'styles-arbor.css'].map((f) => fs.readFileSync(path.join(ROOT, f), 'utf8')).join('').replace(/\/\*[\s\S]*?\*\//g, '');
      check('V37 plus aucune règle de mode sombre dans les styles', !/prefers-color-scheme|data-theme=.dark|\.graphite/.test(css));
      await pj.page.emulateMedia({ reducedMotion: 'no-preference' });
      for (const [r, voulu] of [['#/', ''], ['#/cours', 'fondu'], [`#/s/subjbio0001/${due.id}/fiche`, 'avance'], ['#/cours', 'recule']]) {
        await pj.page.evaluate((x) => { window.__vt = []; if (!window.__svt) { window.__svt = document.startViewTransition.bind(document); document.startViewTransition = (f) => { window.__vt.push(document.documentElement.dataset.vt); return window.__svt(f); }; } location.hash = x; }, r);
        await pj.page.waitForTimeout(700); const vt = (await pj.page.evaluate(() => window.__vt)).join(); if (voulu && vt !== voulu) dep.push(`${r} ${vt} (attendu ${voulu})`);
      }
      check('V38 un onglet se fond, un écran plus profond avance, un retour recule', !dep.length, dep.join(' ; '));
      await pj.page.emulateMedia({ reducedMotion: 'reduce' });
      await pj.page.evaluate(() => { window.__vt = []; location.hash = '#/'; }); await pj.page.waitForTimeout(400);
      const immobile = await pj.page.evaluate(() => ({ vt: window.__vt.length, a: document.getAnimations().filter((a) => a.effect.getComputedTiming().duration > 20).length }));
      check('V39 mouvement réduit : ni passage animé, ni animation', immobile.vt === 0 && immobile.a === 0, JSON.stringify(immobile));
      const aides = [];
      for (const r of ['#/', '#/cours', '#/progression', '#/explorer', '#/studio', '#/pratiquer', '#/connaissance', '#/compagnon', '#/reviser']) { await pj.aller(r); await pj.page.locator('.a-aide-b:visible').first().click(); await pj.page.waitForTimeout(80); aides.push(await pj.page.textContent('#modalTitle')); await pj.page.evaluate(() => document.getElementById('modalClose').click()); await pj.page.waitForTimeout(350); }
      check('V36 l’aide explique chaque écran', new Set(aides).size === 9, aides.join(' | '));
      await pj.aller('#/'); await pj.page.click('#bnMore'); const menu = await pj.page.locator('#mGrid a').evaluateAll((l) => l.map((a) => [a.getAttribute('href'), a.querySelector('b').textContent])); const faux = [];
      for (const [h, nom] of menu) { await pj.aller(h); const t = (await pj.page.textContent('#app h1')).trim(); if (t !== nom) faux.push(`${nom} / ${t}`); }
      check('V37 le menu et la page portent le même nom', menu.length === 5 && !faux.length, faux.join(' ; '));
      await pj.aller('#/');
      await pj.page.evaluate(() => { Course.fromWikipedia = async () => ({ overview: 'Aperçu.', from: 'wiki', notions: [{ title: 'Première', notes: 'La première notion est une idée simple du cours.', keyPoints: [] }] }); });
      await pj.page.fill('#aQ', 'le levier'); await pj.page.press('#aQ', 'Enter'); await pj.page.waitForTimeout(900);
      check('V38 un sujet, une validation : le programme est prêt', /^#\/s\//.test(await pj.page.evaluate(() => location.hash)) && /Le levier/.test(await pj.page.textContent('#app')));
      await pj.aller('#/'); await pj.page.evaluate(() => { Course.fromWikipedia = async () => { throw new Error('Aucun article trouvé.'); }; });
      await pj.page.fill('#aQ', 'zzzz'); await pj.page.press('#aQ', 'Enter'); await pj.page.waitForTimeout(400);
      check('V39 sans source : on le dit, avec une issue', /Aucun article/.test(await pj.page.textContent('.a-etat-d')) && await pj.page.locator('.a-etat-d a[href^="#/explorer/"]').count() === 1);
      await pj.ctx.close();
      // La première leçon de l'exemple, jusqu'au bout : elle explique avant de demander, puis l'accueil en tient compte
      const neuf = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce', serviceWorkers: 'block' });
      await neuf.addInitScript(() => { localStorage.setItem('arbor:intro', '1'); localStorage.setItem('arbor:welcome', '{"how":"t"}'); });
      await neuf.route(/supabase\.co/, (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
      const f1 = await neuf.newPage(); f1.setDefaultTimeout(5000); f1.on('pageerror', (e) => erreurs.push(e.message)); await f1.goto(URL0); await f1.waitForTimeout(900);
      if (await f1.isVisible('.onb-skip')) { await f1.click('.onb-skip'); await f1.waitForTimeout(500); }
      const avant = await f1.textContent('.a-action h1'); await f1.click('.a-action .btn'); await f1.waitForTimeout(300); const vus = [];
      for (let k = 0; k < 20 && await f1.locator('.lesson .ls-foot .btn').count(); k++) {
        vus.push(await f1.locator('.lesson .ls-step').allTextContents().then((l) => l.join('')));
        // dernière carte : double appui sur « Terminer » (ne doit rien casser), puis la leçon se ferme toute seule
        if (await f1.locator('.lesson .ls-card.end').count()) { await f1.evaluate(() => { const b = document.querySelector('.lesson .ls-foot .btn'); b.click(); b.click(); }); await f1.waitForSelector('.lesson', { state: 'detached' }); break; }
        const o = f1.locator('.lesson .ls-opt:enabled'); if (await o.count()) await o.first().click();
        await f1.locator('.lesson .ls-foot .btn').last().click(); await f1.waitForTimeout(120);
      }
      await f1.waitForTimeout(500);
      check('V41 premier jour : la leçon explique avant de questionner', avant === 'Ta première leçon' && vus.findIndex((x) => /Découvre/.test(x)) < vus.findIndex((x) => /Vérifie/.test(x)), `${avant} ${vus.join(',')}`);
      check('V42 une fois la leçon faite, l’accueil passe à la suite', await f1.locator('.a-guide li.fait').count() === 1 && (await f1.textContent('.a-action h1')) !== avant, await f1.textContent('.a-action h1'));
      await neuf.close();
      const sw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8').match(/arbor-v(\d+)/)[1], html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8').match(/ARBOR_VERSION = '(\d+)'/)[1];
      check('V40 la version affichée est la version publiée', sw === html, `${sw} ${html}`);
    })(),
    (async () => { // Téléphone : barre du haut, retour, titre replié, feuille de réponse, barre d'onglets
      const { ctx, page, aller } = await ouvrir({ w: 390, h: 844 });
      const etat = () => page.evaluate(() => { const v = (s) => { const e = document.querySelector(s); return !!e && e.getClientRects().length > 0; }; return { retour: v('.a-retour'), href: document.querySelector('.a-retour').getAttribute('href'), titre: document.documentElement.classList.contains('barre-titre'), texte: document.querySelector('.a-barre-t').textContent, onglets: v('.bottom-nav') }; });
      await aller('#/progression'); const racine = await etat();
      await page.evaluate(() => scrollTo(0, 500)); await page.waitForTimeout(400); const defile = await etat();
      check('V29 un espace n’a pas de bouton retour ; son titre passe dans la barre quand on défile', !racine.retour && !racine.titre && defile.titre && defile.texte === 'Mes progrès', JSON.stringify([racine, defile]));
      await aller('#/trophees'); const sous = await etat();
      await page.click('.a-retour'); await page.waitForTimeout(400);
      check('V30 ailleurs, le retour ramène au niveau au-dessus', sous.retour && await page.evaluate(() => location.hash) === '#/progression', JSON.stringify(sous));
      await aller('#/apprendre/demo'); await page.click('[data-learn="sait-pas"]'); await page.waitForTimeout(400);
      for (let k = 0; k < 4 && !(await page.locator('.learn-choice').count()); k++) { await page.locator('.learn-actions .btn').first().click(); await page.waitForTimeout(400); }
      await page.locator('.learn-choice').first().click(); await page.waitForTimeout(900);
      const f = await page.evaluate(() => { const q = document.querySelector('.learn-fb'), h = q.getBoundingClientRect().top; return { fixe: getComputedStyle(q).position === 'fixed', cache: [...document.querySelectorAll('.learn-choice.ok, .learn-choice.ko')].some((e) => e.getBoundingClientRect().bottom > h) }; });
      check('V31 le retour d’une réponse s’ouvre par le bas sans cacher la bonne réponse', f.fixe && !f.cache, JSON.stringify(f));
      await aller('#/reviser'); check('V32 pendant une révision, la barre d’onglets s’efface ; le retour reste', !(await etat()).onglets && (await etat()).retour);
      await ctx.close();
    })(),
  ]).catch((e) => check('déroulement', false, `${e.message.split('\n')[0]} ${(e.stack.match(/v2\.js:\d+/) || [''])[0]}`));
  check('V28 aucune erreur JavaScript', !erreurs.length, erreurs.slice(0, 6).join(' | '));
  await browser.close(); server.close();
  console.log(failed ? `\n${failed} test(s) en échec` : '\nTout est bon');
  process.exit(failed ? 1 : 0);
})();
