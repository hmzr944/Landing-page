/* Mon abonnement (Learning Plus, Stripe) : l'interface suit exactement ce que répond le serveur.
   Les réponses de la fonction « billing » sont simulées ici avec le contrat réel du serveur (supabase/functions/billing,
   testé à part sous Deno contre un faux Stripe). Ce test vérifie l'interface : aucune décision côté navigateur,
   aucun prix choisi par le navigateur, redirection uniquement vers Stripe, retours de paiement, téléphone.
   Lancer depuis la racine du dépôt :  node tests/billing.js   (Playwright requis). */
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2' };
const server = http.createServer((req, res) => {
  const p = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]).replace(/^\/+/, '') || 'index.html');
  if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(res);
});
let failed = 0;
const check = (name, ok, extra = '') => { console.log(`${ok ? '✓' : '✗'} ${name}${extra ? ' : ' + extra : ''}`); if (!ok) failed++; };
const now = Date.now();
const STATE = { subjects: [], settings: { theme: 'light', mascot: false, newPerDay: 0, dailyGoal: 20 }, stats: { days: {}, calib: {} }, trophies: {}, xp: 0 };
const AUTH = { access_token: 'jeton-de-test', refresh_token: 'r', expires_at: now + 3600e3, email: 'test@example.org' };
const FREE = { plan: 'free', source: null, access_until: null, subscription: null, has_customer: false, sales_open: true, block: null, test_mode: true, trial_days: 0 };
const USAGE = { plan: 'free', month: '2026-12', dialogue: { used: 12, limit: 60 }, generation: { used: 30, limit: 150 }, org: { used: 0, limit: 400 } };
const SUB = (o) => ({ status: 'active', interval: 'month', cancel_at_period_end: false, current_period_end: '2027-01-07T00:00:00Z', trial_end: null, canceled_at: null, ended_at: null, ...o });

async function open(browser, { signed = true, hash = '#/abonnement', w = 1280, h = 900, mobile = false, billing = () => ({ status: 200, body: FREE }), query = '' } = {}) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, serviceWorkers: 'block', colorScheme: 'light', hasTouch: mobile, isMobile: mobile, reducedMotion: 'reduce' });
  await ctx.route(/unpkg|fontshare|fonts\.(googleapis|gstatic)|cdnjs|jsdelivr/, (r) => r.fulfill({ status: 404, body: '' }));
  await ctx.route(/(checkout|billing)\.stripe\.com|evil\.example/, (r) => r.fulfill({ status: 200, contentType: 'text/html', body: '<title>Stripe</title><p>page Stripe simulée</p>' }));
  const calls = [];
  await ctx.route(/supabase\.co/, (r) => {
    const u = r.request().url(), b = JSON.parse(r.request().postData() || '{}');
    if (/functions\/v1\/billing/.test(u)) { calls.push(b); const x = billing(b); return r.fulfill({ status: x.status, contentType: 'application/json', body: JSON.stringify(x.body) }); }
    if (/functions\/v1\/tutor/.test(u) && b.task === 'usage') return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(USAGE) });
    return r.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
  });
  await ctx.addInitScript(([d, a]) => { if (!sessionStorage.getItem('s')) { sessionStorage.setItem('s', 1); localStorage.clear(); localStorage.setItem('arbor:v1', d); if (a) localStorage.setItem('arbor:auth', a); localStorage.setItem('arbor:journey', JSON.stringify({ workspace: 'student', done: true, studentDone: true })); localStorage.setItem('arbor:welcome', '{"how":"test"}'); localStorage.setItem('arbor:intro', '1'); } }, [JSON.stringify(STATE), signed ? JSON.stringify(AUTH) : '']);
  const page = await ctx.newPage(); const errs = []; page.on('pageerror', (e) => errs.push(e.message));
  await page.goto(`http://localhost:${server.address().port}/index.html${query}${hash}`); await page.waitForTimeout(1300);
  return { ctx, page, errs, calls };
}
const text = (page) => page.evaluate(() => document.querySelector('#app').innerText);

(async () => {
  await new Promise((r) => server.listen(0, r));
  const browser = await chromium.launch();

  { // Sans compte : pas d'achat possible, inscription proposée, retour prévu après connexion
    const { ctx, page, errs, calls } = await open(browser, { signed: false, hash: '#/abonnement/plus-annee' });
    const t = await text(page);
    check('B01 sans compte : « Connecte-toi pour t’abonner », offres visibles sans bouton d’achat, aucun appel au paiement', /Connecte-toi pour t’abonner/.test(t) && /59 €/.test(t) && !(await page.$('[data-bill-plan]')) && calls.length === 0, t.slice(0, 160));
    await page.click('#billSignup'); await page.waitForTimeout(500);
    const intent = await page.evaluate(() => localStorage.getItem('arbor:after-auth') || '');
    check('B02 « Créer un compte » ouvre l’inscription et retient le retour vers l’abonnement', (await page.$('.wel')) !== null && /#\/abonnement\/plus-annee/.test(intent), intent);
    check('B03 aucune erreur JavaScript (sans compte)', !errs.length, errs.join(' | ')); await ctx.close();
  }

  { // Offre gratuite, vente ouverte : deux formules ; le navigateur n'envoie que plan + période ; redirection vers Stripe seulement
    const { ctx, page, errs, calls } = await open(browser, { hash: '#/abonnement/plus-annee', billing: (b) => (b.action === 'checkout' ? { status: 200, body: { url: 'https://checkout.stripe.com/c/pay/cs_test_abc' } } : { status: 200, body: FREE }) });
    const t = await text(page);
    check('B04 offre actuelle, quotas du mois réels (12 / 60), mention du mode test', /Ton offre/i.test(t) && /12 \/ 60/.test(t) && /30 \/ 150/.test(t) && /Mode test de Stripe/.test(t), t.slice(0, 200));
    check('B05 deux formules, l’annuelle mise en avant et présélectionnée depuis les tarifs', (await page.$$('[data-bill-plan]')).length === 2 && !!(await page.$('.bill-offer.is-pre [data-bill-plan="year"]')));
    await Promise.all([page.waitForURL(/checkout\.stripe\.com/, { timeout: 5000 }).catch(() => {}), page.click('[data-bill-plan="year"]')]);
    const ck = calls.find((c) => c.action === 'checkout');
    check('B06 « Choisir annuel » : requête { plan: plus, interval: year } sans aucun prix, puis page Stripe Checkout', ck && ck.plan === 'plus' && ck.interval === 'year' && !('price' in ck) && /checkout\.stripe\.com/.test(page.url()), JSON.stringify(ck) + ' ' + page.url());
    check('B07 aucune erreur JavaScript (achat)', !errs.length, errs.join(' | ')); await ctx.close();
  }

  { // Adresse de redirection qui n'est pas Stripe : refusée
    const { ctx, page } = await open(browser, { billing: (b) => (b.action === 'checkout' ? { status: 200, body: { url: 'https://evil.example/pay' } } : { status: 200, body: FREE }) });
    await page.click('[data-bill-plan="month"]'); await page.waitForTimeout(600);
    check('B08 une adresse de paiement qui n’est pas Stripe n’est jamais ouverte', !/evil/.test(page.url()) && /Rien n’a été débité/.test(await page.textContent('#billOfferMsg')), page.url());
    await ctx.close();
  }

  { // Erreurs du serveur dites clairement
    const { ctx, page } = await open(browser, { billing: (b) => (b.action === 'checkout' ? { status: 502, body: { error: 'stripe_indisponible' } } : { status: 200, body: FREE }) });
    await page.click('[data-bill-plan="month"]'); await page.waitForTimeout(500);
    check('B09 Stripe indisponible : message clair, bouton de nouveau utilisable', /Stripe ne répond pas/.test(await page.textContent('#billOfferMsg')) && !(await page.$eval('[data-bill-plan="month"]', (b) => b.disabled)));
    await ctx.close();
  }
  { const { ctx, page } = await open(browser, { billing: () => ({ status: 200, body: { ...FREE, sales_open: false, block: 'offre_non_configuree', test_mode: false } }) });
    const t = await text(page);
    check('B10 vente fermée par le serveur : explication, aucun bouton d’achat, pas de mention de test', /ouvre bientôt/.test(t) && /rien n’est vendu/.test(t) && !(await page.$('[data-bill-plan]')) && !/Mode test/.test(t), t.slice(0, 200));
    await ctx.close(); }

  { // Abonné actif : état, renouvellement, portail Stripe
    const { ctx, page, errs, calls } = await open(browser, { billing: (b) => (b.action === 'portal' ? { status: 200, body: { url: 'https://billing.stripe.com/p/session/test_1' } } : { status: 200, body: { ...FREE, plan: 'plus', source: 'paiement', has_customer: true, subscription: SUB() } }) });
    const t = await text(page);
    check('B11 abonné : « Learning Plus mensuel », puce Actif, date de renouvellement, plus d’offres à acheter', /Learning Plus/.test(t) && /Actif/.test(t) && /Prochain renouvellement le 7 janvier 2027/.test(t) && !(await page.$('[data-bill-plan]')), t.slice(0, 220));
    await Promise.all([page.waitForURL(/billing\.stripe\.com/, { timeout: 5000 }).catch(() => {}), page.click('#billPortal')]);
    check('B12 « Gérer mon abonnement » ouvre le portail client Stripe', calls.some((c) => c.action === 'portal') && /billing\.stripe\.com/.test(page.url()), page.url());
    check('B13 aucune erreur JavaScript (abonné)', !errs.length, errs.join(' | ')); await ctx.close();
  }
  for (const [code, sub, re] of [['B14 paiement refusé', SUB({ status: 'past_due' }), /Paiement à régulariser[\s\S]*Le dernier paiement a échoué/],
    ['B15 résiliation programmée', SUB({ cancel_at_period_end: true }), /Se termine le 7 janvier 2027[\s\S]*reste actif jusqu’au 7 janvier 2027/],
    ['B16 abonnement résilié', SUB({ status: 'canceled' }), /Résilié[\s\S]*Tu es sur l’offre gratuite/]]) {
    const plus = sub.status !== 'canceled';
    const { ctx, page } = await open(browser, { billing: () => ({ status: 200, body: { ...FREE, plan: plus ? 'plus' : 'free', source: plus ? 'paiement' : null, has_customer: true, subscription: sub } }) });
    const t = await text(page);
    check(`${code} : état affiché tel que le serveur le donne`, re.test(t), t.slice(0, 260));
    if (sub.status === 'canceled') check('B17 après résiliation, on peut se réabonner', (await page.$$('[data-bill-plan]')).length === 2);
    await ctx.close();
  }

  { // Retour de Checkout réussi : confirmation par le serveur, adresse nettoyée
    const { ctx, page, calls } = await open(browser, { query: '?checkout=ok&session_id=cs_test_retour123', hash: '#/abonnement/merci', billing: (b) => ({ status: 200, body: { ...FREE, plan: 'plus', source: 'paiement', has_customer: true, subscription: SUB(), checkout: 'complete', payment: 'paid' } }) });
    const t = await text(page);
    const cf = calls.find((c) => c.action === 'confirm');
    check('B18 retour de paiement : confirmation demandée au serveur avec la session Stripe, « Bienvenue dans Learning Plus »', cf && cf.session_id === 'cs_test_retour123' && /Bienvenue dans Learning Plus/.test(t), JSON.stringify(cf));
    check('B19 l’adresse ne garde ni « checkout » ni l’identifiant de session', !/checkout|session_id/.test(page.url()) && /#\/abonnement\/merci$/.test(page.url()), page.url());
    await ctx.close();
  }
  { // Retour réussi mais webhook pas encore arrivé : on relit l'état, sans rien inventer
    let n = 0;
    const { ctx, page } = await open(browser, { query: '?checkout=ok&session_id=cs_test_lent1', hash: '#/abonnement/merci', billing: () => { n++; return { status: 200, body: n < 3 ? FREE : { ...FREE, plan: 'plus', source: 'paiement', has_customer: true, subscription: SUB() } }; } });
    await page.waitForTimeout(4600);
    check('B20 activation en attente : l’état est relu jusqu’à ce que le serveur confirme', n >= 3 && /Bienvenue dans Learning Plus/.test(await text(page)), String(n));
    await ctx.close();
  }
  { const { ctx, page, calls } = await open(browser, { query: '?checkout=annule', hash: '#/abonnement/annule' });
    const t = await text(page);
    check('B21 paiement annulé : « Rien n’a été débité », retour aux offres, aucun appel au paiement', /Rien n’a été débité/.test(t) && !!(await page.$('a[href="#/abonnement"]')) && !calls.some((c) => c.action === 'checkout') && !/checkout=/.test(page.url()));
    await ctx.close(); }

  { // Paramètres : lien vers l'abonnement quand on est connecté
    const { ctx, page } = await open(browser, { hash: '#/' });
    await page.evaluate(() => document.querySelector('[data-act="settings"], #settingsBtn, [aria-label="Paramètres"]')?.click()); await page.waitForTimeout(500);
    const link = await page.$('a[href="#/abonnement"]');
    check('B22 Paramètres → Compte : lien « Mon abonnement »', !!link);
    await ctx.close();
  }

  { // Téléphone : aucune largeur en trop, boutons atteignables
    const { ctx, page, errs } = await open(browser, { w: 390, h: 844, mobile: true });
    const r = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, btn: [...document.querySelectorAll('[data-bill-plan]')].every((b) => b.getBoundingClientRect().width > 200) }));
    check('B23 téléphone 390 px : pas de débordement, boutons pleine largeur', r.sw <= 390 && r.btn, JSON.stringify(r));
    await page.screenshot({ path: path.join(process.env.SHOTS || '/tmp', 'billing-390.png') }).catch(() => {});
    check('B24 aucune erreur JavaScript (téléphone)', !errs.length, errs.join(' | ')); await ctx.close();
  }

  { // Site : le bouton Learning Plus suit la formule affichée
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, reducedMotion: 'reduce' });
    await ctx.route(/fontshare|fonts\.(googleapis|gstatic)|cdnjs|jsdelivr/, (r) => r.fulfill({ status: 404, body: '' }));
    const page = await ctx.newPage(); await page.goto(`http://localhost:${server.address().port}/site/tarifs.html`); await page.waitForTimeout(500);
    const a = () => page.getAttribute('.price:nth-child(2) a.btn', 'href');
    const m = await a(); await page.click('[data-period="y"]'); const y = await a();
    check('B25 Tarifs : « Passer à Plus » mène à l’abonnement mensuel, puis annuel quand on bascule', /index\.html#\/abonnement\/plus-mois$/.test(m) && /#\/abonnement\/plus-annee$/.test(y), `${m} → ${y}`);
    await ctx.close();
  }

  await browser.close(); server.close();
  console.log(failed ? `\n${failed} test(s) en échec` : '\nTout est vert.');
  process.exit(failed ? 1 : 0);
})();
