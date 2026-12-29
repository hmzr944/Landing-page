/* Arbor 5 · corrections de maturité (docs/audit-maturite.md), vérifiées dans le navigateur.
   Lancer depuis la racine du dépôt :  node tests/maturite.js
   Aucun appel réel : Supabase est simulé (réglages d'authentification, fonction tutor), le reste du réseau externe est coupé. */
const http = require('http');
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const ROOT = path.resolve(__dirname, '..');
const SB = 'https://nnqtgwgwalbbhqzceged.supabase.co';
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png', '.woff2': 'font/woff2' };
const server = http.createServer((req, res) => {
  const p = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]).replace(/^\/+/, '') || 'index.html');
  if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(p)] || 'application/octet-stream' });
  fs.createReadStream(p).pipe(res);
});

let failed = 0;
const check = (name, ok, extra = '') => { console.log(`${ok ? '✓' : '✗'} ${name}${extra ? ' : ' + extra : ''}`); if (!ok) failed++; };
const jwt = (sub) => `x.${Buffer.from(JSON.stringify({ sub })).toString('base64url')}.y`;
const lum = (rgb) => { const c = rgb.match(/\d+(\.\d+)?/g).slice(0, 3).map((x) => +x / 255).map((x) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4)); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };

(async () => {
  await new Promise((r) => server.listen(0, r));
  const URL0 = `http://localhost:${server.address().port}/index.html`;
  const browser = await chromium.launch();
  const errors = [];

  async function fresh({ desktop = false, signedIn = false, viewport = { width: 390, height: 844 }, tutor = () => ({ status: 200, body: { ok: true } }) } = {}) {
    const ctx = await browser.newContext({ viewport, serviceWorkers: 'block', reducedMotion: 'reduce' });
    const auth = signedIn ? JSON.stringify({ access_token: jwt('u1'), refresh_token: 'rt', expires_at: Date.now() + 3600e3, email: 'a@exemple.fr' }) : '';
    await ctx.addInitScript(([au, desk]) => {
      try {
        if (!sessionStorage.getItem('s')) {
          sessionStorage.setItem('s', 1); localStorage.clear();
          localStorage.setItem('arbor:v1', JSON.stringify({ subjects: [], settings: {}, stats: {} }));
          localStorage.setItem('arbor:welcome', '{"how":"test"}'); // l'accueil a ses propres suites (welcome, intro)
          if (au) { localStorage.setItem('arbor:auth', au); localStorage.setItem('arbor:journey', JSON.stringify({ workspace: 'student', done: true, studentDone: true })); }
        }
        localStorage.setItem('arbor:intro', '1'); // présentation : tests/intro.js
      } catch (e) { /* about:blank */ }
      if (desk) window.__TAURI_INTERNALS__ = { invoke: () => Promise.resolve(null), transformCallback: () => 0 };
    }, [auth, desktop]);
    const page = await ctx.newPage();
    page.on('pageerror', (e) => errors.push(e.message));
    const calls = [];
    await page.route(`${SB}/**`, async (route) => {
      const u = route.request().url();
      if (u.includes('/auth/v1/settings')) return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ external: { google: true, email: true } }) });
      if (u.includes('/functions/v1/tutor')) {
        if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' } });
        const body = route.request().postDataJSON(); calls.push(body);
        const r = tutor(body);
        return route.fulfill({ status: r.status, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(r.body) });
      }
      if (u.includes('/auth/v1/user')) return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 'u1', email: 'a@exemple.fr' }) });
      return route.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
    });
    await page.route(/^https:\/\/(?!nnqtgwgwalbbhqzceged)/, (r) => r.abort());
    await page.goto(URL0);
    await page.waitForSelector('#app', { state: 'attached' });
    return { ctx, page, calls };
  }

  /* E-02 : « Continuer avec Google » sur le Web, jamais sur l'application Desktop */
  for (const desktop of [false, true]) {
    const { ctx, page } = await fresh({ desktop, viewport: desktop ? { width: 1280, height: 800 } : { width: 390, height: 844 } });
    // même chemin pour les deux : Réglages → Compte → « Se connecter » (le Desktop n'ouvre pas l'accueil au lancement)
    // au téléphone, l'accueil du premier lancement s'ouvre après un court délai : on le passe, comme une personne le ferait
    if (!desktop) { await page.click('.onb.show .onb-skip'); await page.waitForSelector('.onb', { state: 'detached' }); }
    await page.click('#settingsBtn');
    await page.waitForSelector('#acctPwd');
    await page.click('#acctPwd');
    await page.waitForSelector('.wel', { timeout: 8000 });
    await page.waitForTimeout(800);
    const g = await page.evaluate(() => [...document.querySelectorAll('[data-google]')].some((x) => !x.hidden && x.offsetParent));
    const where = await page.evaluate(() => document.documentElement.classList.contains('is-desktop-app'));
    check(desktop ? 'M01 Desktop : pas de connexion Google (elle quitterait l’application)' : 'M02 Web : la connexion Google reste proposée', desktop ? where && !g : !where && g, `desktop=${where} google=${g}`);
    await ctx.close();
  }

  /* D-01 : suppression du compte depuis les Réglages */
  {
    const { ctx, page, calls } = await fresh({ signedIn: true });
    await page.click('#settingsBtn');
    await page.waitForSelector('.acct-del');
    await page.click('.acct-del summary');
    const dis = await page.isDisabled('#acctDel');
    await page.fill('#acctDelOk', 'supprimer');
    const dis2 = await page.isDisabled('#acctDel');
    await page.fill('#acctDelOk', 'SUPPRIMER');
    const en = await page.isEnabled('#acctDel');
    check('M03 bouton verrouillé tant que SUPPRIMER n’est pas écrit en entier', dis && dis2 && en);
    await page.click('#acctDel');
    await page.waitForFunction(() => !localStorage.getItem('arbor:auth'), null, { timeout: 5000 }).catch(() => {});
    const st = await page.evaluate(() => ({ auth: localStorage.getItem('arbor:auth'), data: !!localStorage.getItem('arbor:v1'), toast: document.querySelector('.toasts') ? document.querySelector('.toasts').textContent : '' }));
    check('M04 suppression : demande au serveur avec confirmation, session effacée, cours locaux gardés', calls.length === 1 && calls[0].task === 'delete_account' && calls[0].confirm === 'SUPPRIMER' && !st.auth && st.data && /Compte supprimé/.test(st.toast), JSON.stringify({ calls, ...st }).slice(0, 200));
    await ctx.close();
  }
  {
    const { ctx, page } = await fresh({ signedIn: true, tutor: () => ({ status: 409, body: { error: 'proprietaire' } }) });
    await page.click('#settingsBtn'); await page.click('.acct-del summary');
    await page.fill('#acctDelOk', 'SUPPRIMER'); await page.click('#acctDel');
    await page.waitForFunction(() => /propriétaire/.test((document.querySelector('#acctDelMsg') || {}).textContent || ''), null, { timeout: 5000 }).catch(() => {});
    const st = await page.evaluate(() => ({ auth: !!localStorage.getItem('arbor:auth'), msg: document.querySelector('#acctDelMsg').textContent }));
    check('M05 seule propriétaire d’une organisation : refus expliqué, rien n’est effacé', st.auth && /propriétaire/.test(st.msg), st.msg);
    await ctx.close();
  }

  /* X-01 à X-03, F-01, E-03 : contrastes, bouton principal, toast */
  {
    const { ctx, page } = await fresh({ signedIn: true });
    const t = await page.evaluate(() => { const s = getComputedStyle(document.documentElement); return ['--text-3', '--amber', '--red', '--btn-a'].map((k) => s.getPropertyValue(k).trim().toUpperCase()); });
    check('M06 jetons clairs : texte tertiaire, ambre et rouge assombris, bouton mousse', t.join() === '#56645B,#8A5A0B,#A8321F,#237A50', t.join());
    const pairs = [['#56645B', 'rgb(238, 242, 234)'], ['#8A5A0B', 'rgb(243, 236, 215)'], ['#A8321F', 'rgb(242, 230, 222)'], ['rgb(255, 255, 255)', 'rgb(35, 122, 80)']];
    const hex = (h) => h.startsWith('#') ? `rgb(${parseInt(h.slice(1, 3), 16)}, ${parseInt(h.slice(3, 5), 16)}, ${parseInt(h.slice(5, 7), 16)})` : h;
    const r = pairs.map(([a, b]) => ratio(hex(a), b));
    check('M07 contraste ≥ 4,5:1 sur les fonds clairs mesurés à l’audit', r.every((x) => x >= 4.5), r.map((x) => x.toFixed(2)).join(' · '));
    await page.evaluate(() => FX.toast('Trophée débloqué', 'success'));
    await page.waitForTimeout(400);
    const box = await page.evaluate(() => { const t = document.querySelector('.toast'), n = document.querySelector('.bottom-nav'); return t && n ? { t: t.getBoundingClientRect().bottom, n: n.getBoundingClientRect().top } : null; });
    check('M08 téléphone : le toast reste au-dessus de la barre d’onglets', box && box.t <= box.n, JSON.stringify(box));
    const ch = await page.evaluate(() => Charts.jours([0, 2, 1]));
    check('M09 graphique par jour : groupe nommé, chaque barre est une image nommée (axe aria-prohibited-attr)', /class="ch-days"[^>]*role="group"/.test(ch) && (ch.match(/class="ch-bar"[^>]*role="img"/g) || []).length === 3);
    await ctx.close();
  }

  check('M10 aucune erreur JavaScript', !errors.length, errors.slice(0, 3).join(' | '));
  await browser.close(); server.close();
  console.log(failed ? `\n${failed} échec(s)` : '\nTous les tests passent');
  process.exit(failed ? 1 : 0);
})();
