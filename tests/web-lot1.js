/* Refonte Web, lot 1 : un parcours sans rupture du site à l'apprentissage.
   - Site : « Se connecter » dans la barre, « Commencer gratuitement » vers l'inscription.
   - App : #/connexion et #/inscription ouvrent le vrai écran de compte (Supabase Auth), puis l'adresse revient à #/.
   - Apprendre : tige de progression, plein écran (Échap pour sortir), compagnon contextuel qui cite des sources
     numérotées tirées des cours, et (avec un compte) une réponse fondée sur ces seuls passages.
   - Page Compagnon : promesse claire et sources numérotées. Aucune erreur JavaScript, aucun débordement sur téléphone.
   Lancer depuis la racine du dépôt :  node tests/web-lot1.js   (Playwright requis). */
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
const STATE = { subjects: [{ id: 'subjweb00001', title: 'Physique', color: '#3451D1', icon: 'atom', createdAt: 1, updatedAt: now, root: { id: 'rootweb00001', title: 'Physique', notes: '', explain: '', keyPoints: [], exercises: [], srs: null, status: 'todo', collapsed: false,
  children: [{ id: 'nweblevier01', title: 'Le levier', notes: 'Un levier est une barre rigide qui tourne autour d’un point d’appui. Plus le bras de levier est long, moins l’effort est grand.', explain: '', keyPoints: ['Le point d’appui partage la barre en deux bras.'], exercises: [], srs: null, status: 'todo', collapsed: false, children: [] }] } }],
  settings: { theme: 'light', mascot: false, newPerDay: 0, dailyGoal: 20 }, stats: { days: {}, calib: {} }, trophies: {}, xp: 0 };
const AUTH = { access_token: 'jeton-de-test', refresh_token: 'r', expires_at: now + 3600e3, email: 'test@example.org' };

async function open(browser, { w = 1440, h = 900, signed = false, fresh = false, mobile = false, hash = '#/' } = {}) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, serviceWorkers: 'block', colorScheme: 'light', hasTouch: mobile, isMobile: mobile });
  await ctx.route(/unpkg|fontshare|fonts\.(googleapis|gstatic)|cdnjs|jsdelivr|wikipedia|wikimedia/, (r) => r.fulfill({ status: 404, body: '' }));
  const calls = [];
  await ctx.route(/supabase\.co/, (r) => {
    const u = r.request().url();
    if (/functions\/v1\/tutor/.test(u)) {
      const b = JSON.parse(r.request().postData() || '{}'); calls.push(b);
      if (b.task === 'compagnon') return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ repond: true, reponse: 'Le levier multiplie une force grâce au point d’appui.', citations: [{ passage: b.passages[0].id, extrait: 'Plus le bras de levier est long, moins l’effort est grand.' }], absent: '', exercice: 'Où placer la cale pour soulever une pierre ?', attendu: 'Près de la pierre', approfondir: [], usage: {} }) });
    }
    return r.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
  });
  await ctx.addInitScript(([d, a, fresh]) => { if (!sessionStorage.getItem('s')) { sessionStorage.setItem('s', 1); localStorage.clear(); if (fresh) return; localStorage.setItem('arbor:v1', d); if (a) localStorage.setItem('arbor:auth', a); localStorage.setItem('arbor:journey', JSON.stringify({ workspace: 'student', done: true, studentDone: true })); localStorage.setItem('arbor:welcome', '{"how":"test"}'); localStorage.setItem('arbor:intro', '1'); } }, [JSON.stringify(STATE), signed ? JSON.stringify(AUTH) : '', fresh]);
  const page = await ctx.newPage(); const errs = []; page.on('pageerror', (e) => errs.push(e.message));
  await page.goto(`http://localhost:${server.address().port}/index.html${hash}`); await page.waitForTimeout(1200);
  return { ctx, page, errs, calls };
}

(async () => {
  await new Promise((r) => server.listen(0, r));
  const browser = await chromium.launch();
  { // Site : les entrées du parcours
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    await ctx.route(/unpkg|fontshare|fonts\.(googleapis|gstatic)|cdnjs|jsdelivr/, (r) => r.fulfill({ status: 404, body: '' }));
    const page = await ctx.newPage();
    await page.goto(`http://localhost:${server.address().port}/site/index.html`); await page.waitForTimeout(600);
    const s = await page.evaluate(() => ({ login: (document.querySelector('.s-top .s-login') || {}).getAttribute?.('href') || '', signup: [...document.querySelectorAll('a')].filter((a) => /Commencer gratuitement/.test(a.textContent)).map((a) => a.getAttribute('href')) }));
    check('W01 site : « Se connecter » mène à la connexion de l’app', /index\.html#\/connexion$/.test(s.login), s.login);
    check('W02 site : « Commencer gratuitement » mène à l’inscription', s.signup.length >= 1 && s.signup.every((h) => /#\/inscription$/.test(h)), s.signup.join(' '));
    await ctx.close();
  }
  for (const [hash, title, w] of [['#/inscription', 'Créer un compte', 1440], ['#/connexion', 'Connexion', 1440], ['#/inscription', 'Créer un compte', 390]]) {
    const { ctx, page, errs } = await open(browser, { fresh: true, hash, w, h: w > 500 ? 900 : 844, mobile: w < 500 });
    await page.waitForTimeout(400);
    const r = await page.evaluate(() => ({ t: (document.querySelector('.wel .wel-title') || {}).textContent || '', pass: !!document.querySelector('.wel input[type="password"]'), h: location.hash, n: document.querySelectorAll('.wel').length }));
    check(`W03 ${hash} (${w}px) ouvre l’écran « ${title} » avec son formulaire, puis l’adresse revient à #/`, r.t === title && r.pass && r.h === '#/' && r.n === 1, JSON.stringify(r));
    check(`W04 ${hash} (${w}px) sans erreur JavaScript`, !errs.length, errs.join(' | '));
    await ctx.close();
  }
  { // Apprendre : tige, focus, compagnon contextuel (avec compte)
    const { ctx, page, errs, calls } = await open(browser, { signed: true, hash: '#/apprendre/demo' });
    await page.waitForSelector('.learn-rail', { timeout: 8000 });
    const g = await page.evaluate(() => { const o = document.querySelector('.learn-steps'); return { grow: o.style.getPropertyValue('--grow'), tools: document.querySelectorAll('.learn-tools button').length }; });
    check('W05 Apprendre : la tige de progression porte l’avancement, et deux outils sont proposés', g.grow !== '' && g.tools === 2, JSON.stringify(g));
    await page.click('[data-learn-tool="focus"]'); await page.waitForTimeout(300);
    const f = await page.evaluate(() => ({ on: document.documentElement.classList.contains('learn-focus'), side: getComputedStyle(document.querySelector('.topbar')).display, pressed: document.querySelector('[data-learn-tool="focus"]').getAttribute('aria-pressed') }));
    check('W06 plein écran : la barre latérale disparaît, le bouton l’indique', f.on && f.side === 'none' && f.pressed === 'true', JSON.stringify(f));
    await page.keyboard.press('Escape'); await page.waitForTimeout(200);
    check('W07 Échap quitte le plein écran', !(await page.evaluate(() => document.documentElement.classList.contains('learn-focus'))));
    await page.click('[data-learn-tool="cp"]'); await page.waitForTimeout(400);
    const o = await page.evaluate(() => { const el = document.getElementById('learnCp'); return { open: !!el && !el.hidden, focus: document.activeElement && document.activeElement.id, h: el && el.querySelector('h2').textContent }; });
    check('W08 le compagnon s’ouvre à côté de la notion, le curseur est dans la question', o.open && o.focus === 'lcpQ' && /Compagnon/.test(o.h), JSON.stringify(o));
    await page.fill('#lcpQ', 'À quoi sert le levier ?'); await page.click('.lcp-ask .btn'); await page.waitForTimeout(1200);
    const a = await page.evaluate(() => ({ srcs: [...document.querySelectorAll('.lcp-srcs li')].map((l) => l.textContent.replace(/\s+/g, ' ').trim()), ai: (document.querySelector('.lcp-ai') || {}).textContent || '', sup: document.querySelectorAll('.lcp-ai sup.lcp-n').length }));
    const sent = calls.find((c) => c.task === 'compagnon') || {};
    check('W09 sources numérotées, tirées des cours (Physique › Le levier)', a.srcs.length >= 1 && /^1\s*Physique › Le levier/.test(a.srcs[0]), a.srcs.join(' | '));
    check('W10 seuls les passages des cours partent au serveur, avec le contexte du parcours', (sent.passages || []).length > 0 && /Parcours en cours/.test(sent.contexte || ''), JSON.stringify(sent).slice(0, 160));
    check('W11 la réponse cite sa source par son numéro et propose un exercice', /multiplie une force/.test(a.ai) && a.sup >= 1 && /Où placer la cale/.test(a.ai), a.ai.slice(0, 160));
    await page.keyboard.press('Escape'); await page.waitForTimeout(200);
    const c = await page.evaluate(() => ({ hidden: document.getElementById('learnCp').hidden, back: document.activeElement && document.activeElement.dataset.learnTool }));
    check('W12 Échap ferme le compagnon et rend le focus au bouton', c.hidden && c.back === 'cp', JSON.stringify(c));
    check('W13 aucune erreur JavaScript', !errs.length, errs.join(' | '));
    await ctx.close();
  }
  { // Compagnon sans compte, sur téléphone : sources oui, pas d'appel au serveur, pas de débordement
    const { ctx, page, errs, calls } = await open(browser, { w: 390, h: 844, mobile: true, hash: '#/apprendre/demo' });
    await page.waitForSelector('.learn-rail', { timeout: 8000 });
    await page.click('[data-learn-tool="cp"]'); await page.waitForTimeout(300);
    await page.fill('#lcpQ', 'levier'); await page.click('.lcp-ask .btn'); await page.waitForTimeout(600);
    const r = await page.evaluate(() => { const b = document.getElementById('learnCp').getBoundingClientRect(); return { n: document.querySelectorAll('.lcp-srcs li').length, hint: /Avec un compte/.test(document.querySelector('.lcp-out').textContent), fits: b.left >= 0 && b.right <= innerWidth && b.bottom <= innerHeight, sw: document.documentElement.scrollWidth }; });
    check('W14 téléphone sans compte : sources montrées, le panneau tient dans l’écran', r.n >= 1 && r.hint && r.fits && r.sw <= 390, JSON.stringify(r));
    check('W15 sans compte, aucune demande d’IA n’est envoyée', !calls.some((c) => c.task === 'compagnon'));
    check('W16 aucune erreur JavaScript (téléphone)', !errs.length, errs.join(' | '));
    await ctx.close();
  }
  { // Page Compagnon : promesse et sources numérotées
    const { ctx, page, errs } = await open(browser, { hash: '#/compagnon/levier' });
    const r = await page.evaluate(() => ({ promise: document.querySelectorAll('#app .cp-promise li').length, nums: [...document.querySelectorAll('#app .cp-item .lcp-n')].map((x) => x.textContent), orb: !!document.querySelector('#app .cp-ask .cp-orb') }));
    check('W17 page Compagnon : graine, promesse en trois points, sources numérotées', r.orb && r.promise === 3 && r.nums[0] === '1', JSON.stringify(r));
    check('W18 aucune erreur JavaScript (Compagnon)', !errs.length, errs.join(' | '));
    await ctx.close();
  }
  { // Page Compagnon sur téléphone : pas de débordement, sinon le navigateur dézoome et la barre du bas sort de l'écran
    const { ctx, page, errs } = await open(browser, { w: 390, h: 844, mobile: true, hash: '#/compagnon/levier' });
    const r = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, nav: Math.round(document.querySelector('.bottom-nav').getBoundingClientRect().bottom), ih: innerHeight }));
    check('W19 page Compagnon (390 px) : rien ne déborde, la barre du bas reste dans l’écran', r.sw <= 390 && r.nav <= r.ih, JSON.stringify(r));
    check('W20 aucune erreur JavaScript (Compagnon, téléphone)', !errs.length, errs.join(' | '));
    await ctx.close();
  }
  { // Tarifs : les cartes sous le bandeau, colonnes selon la largeur, boutons alignés, « Se connecter » lisible
    for (const [w, cols] of [[1440, 4], [1024, 2], [390, 1]]) {
      const ctx = await browser.newContext({ viewport: { width: w, height: 900 }, reducedMotion: 'reduce' });
      await ctx.route(/fontshare|fonts\.(googleapis|gstatic)|cdnjs|jsdelivr/, (r) => r.fulfill({ status: 404, body: '' }));
      const page = await ctx.newPage(); const errs = []; page.on('pageerror', (e) => errs.push(e.message));
      await page.goto(`http://localhost:${server.address().port}/site/tarifs.html`); await page.waitForTimeout(700);
      const r = await page.evaluate(() => {
        const hero = document.querySelector('.hero').getBoundingClientRect(), cards = [...document.querySelectorAll('.v3s-prices .price')];
        const tops = new Set(cards.map((c) => Math.round(c.getBoundingClientRect().top + scrollY)));
        const firstRow = cards.filter((c) => Math.abs(c.getBoundingClientRect().top - cards[0].getBoundingClientRect().top) < 20 || c.classList.contains('featured-price') && Math.abs(c.getBoundingClientRect().top - cards[0].getBoundingClientRect().top) < 20).length;
        const btn = cards.map((c) => c.querySelector('.btn')).filter(Boolean);
        const login = document.querySelector('.s-cta .s-login'); const lc = login ? getComputedStyle(login).color : '';
        // Fond réel derrière « Se connecter » : les couches semi-transparentes sont composées jusqu'à la page.
        const rgba = (s) => { const m = (s.match(/[\d.]+/g) || []).map(Number); return m.length < 3 ? [0, 0, 0, 0] : [m[0], m[1], m[2], m[3] === undefined ? 1 : m[3]]; };
        const couches = []; for (let e = login; e; e = e.parentElement) couches.push(rgba(getComputedStyle(e).backgroundColor));
        const fond = couches.reverse().reduce((b, c) => [0, 1, 2].map((i) => c[i] * c[3] + b[i] * (1 - c[3])), [255, 255, 255]);
        const lum = (c) => { const v = c.slice(0, 3).map((x) => { x /= 255; return x <= .03928 ? x / 12.92 : Math.pow((x + .055) / 1.055, 2.4); }); return .2126 * v[0] + .7152 * v[1] + .0722 * v[2]; };
        const a = lum(rgba(lc)), z = lum(fond); const ct = +((Math.max(a, z) + .05) / (Math.min(a, z) + .05)).toFixed(2);
        return { gap: Math.round(Math.min(...cards.map((c) => c.getBoundingClientRect().top)) - hero.bottom), cols: firstRow, btns: btn.length, over: btn.some((b) => b.scrollWidth > b.clientWidth + 1), sw: document.documentElement.scrollWidth, lc, ct, fond: fond.map(Math.round).join(','), vis: cards.every((c) => getComputedStyle(c).opacity === '1') };
      });
      check(`T01 Tarifs ${w}px : les cartes commencent sous le bandeau, jamais sur son fond`, r.gap >= 0, JSON.stringify(r));
      check(`T02 Tarifs ${w}px : ${cols} colonne(s), quatre boutons sans débordement, aucune largeur en trop`, r.cols === cols && r.btns === 4 && !r.over && r.sw <= w && r.vis, JSON.stringify(r));
      if (w > 900) check(`T03 « Se connecter » se lit sur la barre (contraste 4,5 au moins)`, r.ct >= 4.5, `${r.lc} sur ${r.fond} : ${r.ct}`);
      check(`T04 Tarifs ${w}px sans erreur JavaScript`, !errs.length, errs.join(' | '));
      await ctx.close();
    }
  }
  { // Écrans de compte : écran partagé sur grand écran, formulaire seul sur téléphone
    for (const [w, h, split] of [[1440, 900, true], [390, 844, false]]) {
      const { ctx, page, errs } = await open(browser, { fresh: true, hash: '#/connexion', w, h, mobile: w < 500 });
      await page.waitForTimeout(400);
      const r = await page.evaluate(() => { const side = document.querySelector('.wel .wel-side'), form = document.querySelector('.wel form'); const sr = side.getBoundingClientRect(), fr = form.getBoundingClientRect();
        return { auth: document.querySelector('.wel').classList.contains('is-auth'), side: getComputedStyle(side).display !== 'none' && sr.width > 300, left: fr.right <= sr.left || getComputedStyle(side).display === 'none', steps: side.querySelectorAll('.ws-steps li').length, sw: document.documentElement.scrollWidth }; });
      check(`A01 connexion ${w}px : ${split ? 'formulaire à gauche, méthode Arbor à droite (6 étapes)' : 'formulaire seul, sans panneau'}`, r.auth && r.side === split && r.left && r.steps === 6 && r.sw <= w, JSON.stringify(r));
      check(`A02 connexion ${w}px sans erreur JavaScript`, !errs.length, errs.join(' | '));
      await ctx.close();
    }
  }
  await browser.close(); server.close();
  console.log(failed ? `\n${failed} échec(s)` : '\nTout est vert.');
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
