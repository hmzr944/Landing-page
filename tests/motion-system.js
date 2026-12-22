/* Motion Design System d'Arbor (docs/motion-design-system.md) et parcours « Apprendre une notion » de bout en bout.
   Ce qui est vérifié, dans un vrai navigateur, sur téléphone et ordinateur :
   - T  les tokens de mouvement existent et aucune nouvelle courbe n'est inventée hors des tokens ;
   - B  l'appui sur un bouton est court (identité validée : scale .97, 120 ms) ;
   - L  parcours complet de la démonstration jusqu'au bilan : chaque nouvelle étape commence en haut de l'écran,
        le focus est sur la question, la barre de progression ne recule jamais, le retour d'une réponse est visible
        en entier, aucun décalage de mise en page (CLS) ;
   - R  « réduire les animations » et mode calme : mêmes repères (défilement, focus, progression), aucun mouvement ;
   - G  les cartes « poussent » à la première visite d'un écran, pas aux suivantes.
   Lancer depuis la racine du dépôt :  node tests/motion-system.js   (Playwright requis). */
require('./ancienne-interface'); // interface d'avant la V2 (?flags=-v2) ; la V2 : tests/v2.js
const http = require('http');
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png' };
const server = http.createServer((req, res) => {
  const p = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]).replace(/^\/+/, '') || 'index.html');
  if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(p)] || 'application/octet-stream' });
  fs.createReadStream(p).pipe(res);
});
let failed = 0;
const check = (name, ok, extra = '') => { console.log(`${ok ? '✓' : '✗'} ${name}${extra ? ' : ' + extra : ''}`); if (!ok) failed++; };
const leaf = (id, t) => ({ id, title: t, notes: `${t} : une notion du cours.`, explain: '', keyPoints: [], exercises: [], srs: null, status: 'todo', collapsed: false, children: [] });
const state = (calm) => JSON.stringify({ subjects: ['Biologie', 'Réseaux', 'Histoire'].map((t, i) => ({ id: `subj0000000${i}`, title: t, color: '#3451D1', icon: 'code', createdAt: 1, updatedAt: Date.now(), root: { id: `root000000${i}`, title: t, notes: '', explain: '', keyPoints: [], exercises: [], srs: null, status: 'todo', collapsed: false, children: [leaf(`n${i}aaaaaaaa1`, 'Notion A'), leaf(`n${i}aaaaaaaa2`, 'Notion B')] } })),
  settings: { theme: 'light', mascot: false, calm: !!calm }, stats: { days: {}, calib: {} }, trophies: {}, xp: 0, profile: { done: true, how: 'skip', at: 1 } });

(async () => {
  await new Promise((r) => server.listen(0, r));
  const URL0 = `http://localhost:${server.address().port}/index.html`;
  const browser = await chromium.launch();
  const errors = [];
  async function open(hash, { motion = 'no-preference', calm = false, viewport = { width: 390, height: 700 } } = {}) {
    const ctx = await browser.newContext({ viewport, isMobile: viewport.width < 900, hasTouch: viewport.width < 900, serviceWorkers: 'block', reducedMotion: motion });
    await ctx.addInitScript((d) => { try { if (!sessionStorage.getItem('s')) { sessionStorage.setItem('s', 1); localStorage.clear(); localStorage.setItem('arbor:v1', d); localStorage.setItem('arbor:welcome', '{"how":"t"}'); } } catch (e) { /* rien */ } }, state(calm));
    await ctx.addInitScript(() => { window.__cls = 0; try { new PerformanceObserver((l) => l.getEntries().forEach((e) => { if (!e.hadRecentInput) window.__cls += e.value; })).observe({ type: 'layout-shift', buffered: true }); } catch (e) { /* non pris en charge */ } });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(`${URL0}${hash}`); await page.waitForTimeout(500);
    return { ctx, page };
  }

  /* T. Tokens */
  {
    const css = fs.readFileSync(path.join(ROOT, 'styles.css'), 'utf8');
    const { ctx, page } = await open('#/');
    const tok = await page.evaluate(() => ['--ease-out', '--ease-in-out', '--ease-out-expo', '--ease-drawer', '--ease-exit', '--ease-overshoot', '--d-press', '--d-fast', '--d-ui', '--d-enter', '--d-sheet', '--d-reveal', '--d-celebrate', '--mo-shift', '--mo-press', '--mo-stagger']
      .filter((k) => !getComputedStyle(document.documentElement).getPropertyValue(k).trim()));
    check('T1 les 16 tokens de mouvement sont définis sur :root', !tok.length, tok.join(', '));
    const after = css.slice(css.indexOf('--mo-stagger:'));
    const raw = (after.match(/cubic-bezier\(/g) || []).length;
    check('T2 aucune nouvelle courbe inventée hors des tokens (13 courbes de marque historiques au plus)', raw <= 13, `${raw}`);
    check('T3 la courbe à rebond ne sert plus qu’à travers son token (marque et réussite)', !/cubic-bezier\(0\.34, 1\.56, 0\.64, 1\)/.test(after));
    // audit motion (décembre 2026) : un seul système
    check('T4 plus aucune courbe écrite en dur hors des tokens', raw === 0, `${raw}`);
    const animJs = fs.readFileSync(path.join(ROOT, 'js/anim.js'), 'utf8');
    check('T5 GSAP lit les courbes des tokens (ni power3 ni back.out dans js/anim.js)', !/power\d|back\.out|elastic/.test(animJs));
    check('T6 une seule source de mouvement pour la modale (js/motion.js, pas js/anim.js)', !/getElementById\('modal'\)/.test(animJs));
    check('T7 pas de reflet en boucle sur les boutons, pas de halo qui se déforme en boucle', !/btn-sheen/.test(css) && !/animation:\s*morph/.test(css));
    const calmOk = ['js/fx.js', 'js/mascot.js', 'js/anim.js', 'js/motion.js'].filter((f) => !/classList\.contains\('calm'\)/.test(fs.readFileSync(path.join(ROOT, f), 'utf8')));
    check('T8 le mode calme coupe aussi confettis et mascotte (même règle que « réduire les animations »)', !calmOk.length, calmOk.join(', '));
    // second passage (6 décembre 2026)
    const TOKMS = [120, 150, 160, 180, 200, 220, 240, 250, 260, 280, 300, 380, 400, 420, 450, 500, 520, 550, 700];
    const strays = [];
    for (const m of css.matchAll(/(?<![\w-])(?:transition|animation)(?:-duration)?\s*:([^;{}]+)/g)) {
      for (const layer of m[1].split(/,(?![^(]*\))/)) {
        if (/infinite/.test(layer)) continue;
        const t = /(?<![\w.(-])(\d*\.?\d+)(ms|s)\b/.exec(layer); if (!t) continue;
        const v = Math.round(t[2] === 's' ? parseFloat(t[1]) * 1000 : parseFloat(t[1]));
        if (TOKMS.includes(v)) strays.push(layer.trim().slice(0, 50));
      }
    }
    check('T9 aucune durée d’interface écrite en dur quand un token existe (120 à 700 ms → --d-*)', !strays.length, strays.slice(0, 3).join(' | '));
    const appJs = fs.readFileSync(path.join(ROOT, 'js/app.js'), 'utf8');
    check('T10 carte de révision : ni courbe en dur ni flou, durées et courbes lues dans les tokens', !/cubic-bezier\(/.test(appJs) && !/filter: 'blur/.test(appJs) && /moTok\('--ease-exit'/.test(appJs));
    const motionJs = fs.readFileSync(path.join(ROOT, 'js/motion.js'), 'utf8');
    check('T11 la feuille à l’appui est réservée aux choix rares (ni .btn ni cartes ni onglets)', !/const PRESS = '[^']*(\.btn|\.subject-card|\.topnav|\.bottom-nav)/.test(motionJs));
    check('T12 plus de déplacement en left pour la pousse du formulaire d’avis (transform)', !/\.fb-sprout[^}]*transition: left/.test(css));
    const loops = (css.match(/infinite/g) || []).length;
    check('T13 boucles infinies sous contrôle (29 au plus : Pousse, chargements, micro, aurore)', loops <= 29, `${loops}`);
    const press = await page.evaluate(() => {
      const b = document.createElement('button'); b.className = 'btn'; b.textContent = 'x'; document.body.appendChild(b);
      const cs = getComputedStyle(b); const r = { d: cs.transitionDuration, p: cs.transitionProperty }; b.remove(); return r;
    });
    const tdur = parseFloat(press.d.split(',')[press.p.split(',').map((x) => x.trim()).indexOf('transform')]) * 1000;
    check('B1 le retour d’un bouton dure 220 ms au plus (avant : 420 ms élastique)', tdur > 0 && tdur <= 220, `${tdur} ms`);
    await ctx.close();
  }

  /* L. Parcours complet de la démonstration, téléphone puis ordinateur */
  async function parcours(label, opts) {
    const { ctx, page } = await open('#/apprendre/demo', opts);
    // barre latérale (grand écran) : elle ne recouvre pas le haut du contenu, la limite est alors 0
    const topbar = await page.evaluate(() => { const t = document.querySelector('.topbar'); if (!t) return 0; const r = t.getBoundingClientRect(); return r.height > r.width ? 0 : r.bottom; });
    const vh = opts.viewport ? opts.viewport.height : 700;
    let replays = 0, steps = 0, answers = 0, badTop = [], badFocus = [], fbCut = [], back = [], lastP = -1, sawStep = false, sawJust = false, sawMove = false, bilan = false;
    const snap = () => page.evaluate(() => {
      const st = document.querySelector('.learn-stage'); const bar = st && st.querySelector('.learn-progress > span'); const fb = st && st.querySelector('.learn-fb');
      return { top: st ? st.getBoundingClientRect().top : null, inStage: !!(st && st.contains(document.activeElement)), p: bar ? parseFloat(bar.style.getPropertyValue('--p1')) : null,
        fbBottom: fb ? Math.max(fb.getBoundingClientRect().bottom, (fb.querySelector('.btn') || fb).getBoundingClientRect().bottom) : null,
        limit: (() => { const n = document.querySelector('.bottom-nav'); const r = n && n.getBoundingClientRect(); return r && r.height && getComputedStyle(n).display !== 'none' && r.top < innerHeight ? r.top : innerHeight; })(), step: st && st.classList.contains('mo-step'), just: !!(st && st.querySelector('.mo-just')), move: !!(st && st.querySelector('.learn-progress.mo-move')),
        anim: st ? [...st.children].filter((c) => !c.matches('.learn-progress')).some((c) => getComputedStyle(c).animationName !== 'none' && parseFloat(getComputedStyle(c).animationDuration) > 0.01) : false,
        replay: st ? [...st.children].filter((c) => !c.matches('.learn-progress, .learn-fb')).some((c) => getComputedStyle(c).animationName !== 'none' && parseFloat(getComputedStyle(c).animationDuration) > 0.01) : false,
        eyebrow: (st && st.querySelector('.learn-eyebrow') || {}).textContent || '', sum: document.querySelectorAll('.learn-sum li').length };
    });
    const res = { animSeen: false };
    for (let k = 0; k < 70; k++) {
      const choice = page.locator('.learn-choice:not([disabled])').first();
      const next = page.locator('.learn-stage [data-learn="next"], .learn-stage [data-learn="sait-pas"]').first();
      if (await choice.count()) {
        await choice.scrollIntoViewIfNeeded(); await choice.click(); await page.waitForTimeout(650); answers++;
        const s = await snap(); if (s.just) sawJust = true; if (s.replay) replays++;
        if (s.fbBottom != null && s.fbBottom > s.limit + 1) fbCut.push(`${s.eyebrow}:${Math.round(s.fbBottom)}`);
      } else if (await next.count()) {
        await next.click(); await page.waitForTimeout(450); steps++;
        const s = await snap(); if (s.step) sawStep = true; if (s.move) sawMove = true; if (s.anim) res.animSeen = true;
        if (s.top < topbar - 1 || s.top > vh * 0.6) badTop.push(`${s.eyebrow}:${Math.round(s.top)}`);
        if (!s.inStage) badFocus.push(s.eyebrow);
        if (s.p != null) { if (s.p < lastP - 0.001) back.push(`${lastP}→${s.p}`); lastP = s.p; }
        if (s.sum === 3) { bilan = true; break; }
      } else break;
    }
    const cls = await page.evaluate(() => window.__cls);
    check(`${label} L1 le parcours de démonstration va jusqu’au bilan (trois mesures)`, bilan, `${steps} étapes, ${answers} réponses`);
    check(`${label} L2 chaque nouvelle étape commence en haut de l’écran, sous la barre d’Arbor`, !badTop.length, badTop.join(' ; '));
    check(`${label} L3 le focus suit la nouvelle étape (clavier, lecteur d’écran)`, !badFocus.length, badFocus.join(' ; '));
    check(`${label} L4 la barre de progression n’avance que vers l’avant`, !back.length && lastP === 1, `${back.join(' ; ')} fin=${lastP}`);
    check(`${label} L5 le retour d’une réponse et son bouton sont visibles en entier, au-dessus de la barre de navigation`, !fbCut.length, fbCut.join(' ; '));
    check(`${label} L8 répondre ne rejoue pas l’entrée de la question et des choix (seul le retour apparaît)`, !replays, `${replays} fois`);
    check(`${label} L6 aucun décalage de mise en page pendant le parcours (CLS < 0,05)`, cls < 0.05, cls.toFixed(4));
    await ctx.close();
    return { sawStep, sawJust, sawMove, animSeen: res.animSeen };
  }
  const tel = await parcours('[téléphone]', { viewport: { width: 390, height: 700 } });
  check('[téléphone] L7 les repères de mouvement jouent (étape, réponse, progression)', tel.sawStep && tel.sawJust && tel.sawMove && tel.animSeen, JSON.stringify(tel));
  await parcours('[ordinateur]', { viewport: { width: 1280, height: 800 } });

  /* R. Mouvement réduit et mode calme : mêmes repères, aucune animation */
  for (const [label, opts] of [['[mouvement réduit]', { motion: 'reduce' }], ['[mode calme]', { calm: true }]]) {
    const r = await parcours(label, { ...opts, viewport: { width: 390, height: 700 } });
    check(`${label} R1 aucune animation d’étape ne joue`, !r.animSeen);
  }

  /* G. Fréquence : la pousse des cartes à la première visite seulement */
  {
    const { ctx, page } = await open('#/cours');
    const first = await page.evaluate(() => document.querySelectorAll('.subject-card.mo-grow').length);
    await page.waitForTimeout(1700);
    await page.evaluate(() => { location.hash = '#/progression'; }); await page.waitForTimeout(600);
    await page.evaluate(() => { location.hash = '#/cours'; });
    // l'opacité de chaque carte ne doit jamais redescendre (avant : « enter » puis « rise », la carte clignotait)
    const samples = [];
    for (let k = 0; k < 10; k++) { await page.waitForTimeout(120); samples.push(await page.evaluate(() => [...document.querySelectorAll('.subject-card')].map((c) => +getComputedStyle(c).opacity))); }
    const dips = samples.slice(1).filter((row, k) => row.some((o, i) => samples[k][i] != null && o < samples[k][i] - 0.02)).length;
    await page.waitForTimeout(500);
    const again = await page.evaluate(() => document.querySelectorAll('.subject-card.mo-grow').length);
    const vis = await page.evaluate(() => [...document.querySelectorAll('.subject-card')].every((c) => getComputedStyle(c).opacity === '1'));
    check('G1 première visite de « Mes cours » : les cartes poussent', first >= 3, `${first}`);
    check('G2 visite suivante : la pousse ne rejoue pas, les cartes finissent pleinement visibles', again === 0 && vis, `${again} animées`);
    check('G3 aucune carte ne clignote au retour sur l’écran (opacité jamais en baisse)', dips === 0, `${dips} baisses`);
    await ctx.close();
  }

  check('Aucune erreur JavaScript', !errors.length, errors.slice(0, 3).join(' | '));
  await browser.close(); server.close();
  console.log(failed ? `\n${failed} échec(s)` : '\nTout est vert.');
  process.exit(failed ? 1 : 0);
})();
