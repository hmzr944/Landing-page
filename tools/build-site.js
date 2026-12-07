/* Arbor · génère le site public (site/*.html, site/docs/*.html) à partir de site/src/.
   Chaque source commence par une ligne de métadonnées :  <!-- {"title": "...", "desc": "..."} -->
   Le gabarit (en-tête, navigation, pied de page, documentation) est ici, une seule fois.
   Lancer :  node tools/build-site.js        Vérifier sans écrire (CI) :  node tools/build-site.js --check */
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..'), SITE = path.join(ROOT, 'site'), SRC = path.join(SITE, 'src');
const REPO = 'hmzr944/Landing-page';
const check = process.argv.includes('--check');

const PAGES = [
  { id: 'index', nav: 'Découvrir' },
  { id: 'telecharger', nav: 'Télécharger' },
  { id: 'mobile', nav: 'Mobile' },
  { id: 'tarifs', nav: 'Tarifs' },
];
const DOCS = [
  ['Prise en main', [['index', 'compass', 'Vue d’ensemble'], ['demarrer', 'flag', 'Premiers pas'], ['plateformes', 'devices', 'Web, ordinateur, téléphone']]],
  ['Apprendre', [['apprendre', 'tree-structure', 'Fiches et parcours'], ['reviser', 'brain', 'Réviser et mémoriser'], ['compagnon', 'chats-circle', 'Compagnon Arbor'], ['importer', 'file-arrow-up', 'Importer des ressources'], ['partager', 'share-network', 'Partager et sauvegarder']]],
  ['Organisations', [['business', 'buildings', 'Arbor Business'], ['transmission', 'hand-heart', 'Transmission']]],
  ['Installer', [['installer', 'desktop', 'Windows et macOS'], ['telephone', 'device-mobile', 'Sur téléphone']]],
  ['Confiance', [['sources', 'seal-check', 'Sources : rien d’inventé'], ['donnees', 'shield-check', 'Données et confidentialité'], ['faq', 'question', 'Questions fréquentes']]],
];
const FLAT = DOCS.flatMap(([, items]) => items);

const LOGO = `<svg viewBox="0 0 48 48" aria-hidden="true"><defs><linearGradient id="sA" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#19B387"/><stop offset="1" stop-color="#0B6E6A"/></linearGradient><linearGradient id="sT" gradientUnits="userSpaceOnUse" x1="0" y1="34" x2="0" y2="9"><stop offset="0" stop-color="#136247"/><stop offset=".55" stop-color="#2E9E6E"/><stop offset="1" stop-color="#8FDCA8"/></linearGradient><linearGradient id="sL" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#FF4F7B"/><stop offset=".6" stop-color="#FF8A4C"/><stop offset="1" stop-color="#FFB020"/></linearGradient></defs><path fill="url(#sA)" fill-rule="evenodd" d="M19 20 C11 20 5.5 26 5.5 33 C5.5 40.2 10.8 45 17.6 45 C21.8 45 25 43 27 40 C27.6 43 29.8 45 33 45 L35 45 L35 39.8 L34.1 39.8 C33.1 39.8 32.7 39.2 32.7 37.8 L32.7 28 C32.7 22.6 28 20 19 20 Z M19.4 26.4 C15.2 26.4 12.4 29.2 12.4 33 C12.4 36.8 14.9 39.4 18.6 39.4 C23 39.4 26 36.2 26 32.4 C26 28.6 23.5 26.4 19.4 26.4 Z"/><path fill="url(#sT)" d="M32.7 34 L32.7 22 C32.7 16.4 34.2 12.2 37.6 8.6 L39.6 10.4 C36.8 13.6 35.4 17.4 35.4 22.4 L35.4 34 Z"/><path fill="url(#sL)" d="M38.2 9.4 C39.4 3 44.6 0.6 47.6 1.4 C47.8 8.2 44 12.6 38.8 12.2 Z"/><path fill="#FFB020" d="M33.6 17.4 C31.4 12.4 26.4 11.2 23.4 12.8 C25 17.2 29.4 19.4 33.4 18.8 Z"/></svg>`;

function shell({ title, desc, root, current, body }) {
  const app = `${root}../index.html#/`;
  const nav = [...PAGES.map((p) => [p.id === 'index' ? `${root}index.html` : `${root}${p.id}.html`, p.nav, p.id]), [`${root}docs/index.html`, 'Documentation', 'docs']];
  return `<!doctype html>
<html lang="fr">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
  <title>${title}</title>
  <meta name="description" content="${desc}" />
  <meta name="theme-color" content="#06251C" />
  <meta property="og:title" content="${title}" />
  <meta property="og:description" content="${desc}" />
  <meta property="og:image" content="https://hmzr944.github.io/Landing-page/site/img/og-arbor.png" />
  <meta name="color-scheme" content="light" />
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <!-- SF Pro sur les appareils Apple (police système) ; Inter, très proche, ailleurs -->
  <link href="https://fonts.googleapis.com/css2?family=Geist:wght@400;500;600;700&display=swap" rel="stylesheet" />
  <link href="https://api.fontshare.com/v2/css?f[]=satoshi@500,700&display=swap" rel="stylesheet" />
  <link rel="stylesheet" href="${root}../assets/phosphor/regular/style.css" />
  <link rel="stylesheet" href="${root}../assets/phosphor/fill/style.css" />
  <link rel="stylesheet" href="${root}site.css" />
  <link rel="stylesheet" href="${root}site-v2.css" />
  <link rel="stylesheet" href="${root}site-v3.css" />
  <link rel="icon" href="${root}../icons/icon-192.png" />
  <link rel="apple-touch-icon" href="${root}../icons/apple-touch-icon.png" />
</head>
<body>
  <a class="skip" href="#contenu">Aller au contenu</a>
  <header class="s-top">
    <div class="wrap">
      <a class="s-brand" href="${root}index.html" aria-label="Arbor, accueil du site">${LOGO}<span translate="no">Arbor</span></a>
      <nav class="s-nav" aria-label="Site">${nav.map(([h, l, id]) => `<a href="${h}"${id === current ? ' aria-current="page"' : ''}>${l}</a>`).join('')}</nav>
      <div class="s-cta"><a class="s-login" href="${app}connexion">Se connecter</a><a class="btn sm primary" href="${app}">Ouvrir Arbor Web</a></div>
      <button class="s-menu" type="button" aria-label="Menu" aria-expanded="false"><i class="ph ph-list" aria-hidden="true"></i></button>
    </div>
  </header>
  <main id="contenu">
${body}
  </main>
  <footer class="s-foot">
    <div class="wrap">
      <div><a class="s-brand" href="${root}index.html">${LOGO}<span translate="no">Arbor</span></a><p style="margin-top:12px">Apprendre, comprendre, pratiquer, maîtriser. Un même compte sur le Web, l’ordinateur et le téléphone.</p></div>
      <div><b>Arbor</b><a href="${app}">Arbor Web</a><a href="${root}telecharger.html">Windows et macOS</a><a href="${root}mobile.html">Téléphone</a><a href="${root}tarifs.html">Tarifs</a></div>
      <div><b>Documentation</b><a href="${root}docs/demarrer.html">Premiers pas</a><a href="${root}docs/apprendre.html">Fiches et parcours</a><a href="${root}docs/business.html">Arbor Business</a></div>
      <div><b>Confiance</b><a href="${root}docs/sources.html">Sources</a><a href="${root}docs/donnees.html">Données</a><a href="${root}docs/faq.html">Questions fréquentes</a></div>
    </div>
  </footer>
  <script src="https://cdnjs.cloudflare.com/ajax/libs/gsap/3.12.5/gsap.min.js" defer></script>
  <script src="https://cdnjs.cloudflare.com/ajax/libs/gsap/3.12.5/ScrollTrigger.min.js" defer></script>
  <script src="${root}site.js" defer></script>
  <script src="${root}site-v3.js" defer></script>
  <script src="${root}site-motion.js" defer></script>
</body>
</html>
`;
}

function docShell(id, inner) {
  const i = FLAT.findIndex(([x]) => x === id);
  const prev = FLAT[i - 1], next = FLAT[i + 1];
  const side = DOCS.map(([g, items]) => `<p>${g}</p><div class="grp">${items.map(([x, ic, l]) => `<a href="${x}.html"${x === id ? ' aria-current="page"' : ''}><i class="ph-fill ph-${ic}" aria-hidden="true"></i>${l}</a>`).join('')}</div>`).join('');
  const select = `<label class="docs-sel-l"><span class="skip">Aller à une page</span><select class="docs-sel">${DOCS.map(([g, items]) => `<optgroup label="${g}">${items.map(([x, , l]) => `<option value="${x}.html"${x === id ? ' selected' : ''}>${l}</option>`).join('')}</optgroup>`).join('')}</select></label>`;
  const pager = `<nav class="doc-pager" aria-label="Pages voisines">${prev ? `<a href="${prev[0]}.html"><small>Précédent</small>${prev[2]}</a>` : ''}${next ? `<a class="next" href="${next[0]}.html"><small>Suivant</small>${next[2]}</a>` : ''}</nav>`;
  const group = (DOCS.find(([, items]) => items.some(([x]) => x === id)) || ['Documentation'])[0];
  const index = JSON.stringify(FLAT.map(([x, ic, l]) => [x, ic, l, (DOCS.find(([, it]) => it.some(([y]) => y === x)) || [''])[0]])).replace(/"/g, '&quot;');
  return `    <div class="doc-band v3s-band" data-beam><div class="v3-beam" aria-hidden="true"></div><div class="wrap"><p class="v3-pill"><i class="ph-fill ph-book-open-text" aria-hidden="true"></i>Documentation · ${group}</p><p class="db-t">Tout ce qu’Arbor fait, et comment.</p><p>Rien n’est annoncé ici qui n’existe pas dans l’app.</p>
      <form class="v3s-find" role="search" data-index="${index}"><i class="ph ph-magnifying-glass" aria-hidden="true"></i><label class="v3-sr" for="docFind">Chercher une page de la documentation</label><input id="docFind" type="search" autocomplete="off" placeholder="Chercher une page…  ( / )" aria-controls="docFindList" aria-autocomplete="list" /><ul id="docFindList" role="listbox" hidden></ul></form></div></div>
    <div class="wrap docs"><nav class="docs-nav" aria-label="Documentation">${side}</nav><div>${select}<article class="doc">
${inner}
${pager}</article></div></div>`;
}

function read(file) {
  const raw = fs.readFileSync(file, 'utf8');
  const m = raw.match(/^<!--\s*(\{.*?\})\s*-->\s*\n/);
  if (!m) throw new Error(`${path.relative(ROOT, file)} : ligne de métadonnées manquante`);
  return { meta: JSON.parse(m[1]), body: raw.slice(m[0].length).replace(/\{\{repo\}\}/g, REPO) };
}

const out = [];
for (const p of PAGES) {
  const { meta, body } = read(path.join(SRC, `${p.id}.html`));
  out.push([path.join(SITE, `${p.id}.html`), shell({ ...meta, root: '', current: p.id, body: body.replace(/\{\{app\}\}/g, '../index.html#/') })]);
}
for (const [id] of FLAT) {
  const { meta, body } = read(path.join(SRC, 'docs', `${id}.html`));
  out.push([path.join(SITE, 'docs', `${id}.html`), shell({ title: `${meta.title} · Documentation Arbor`, desc: meta.desc, root: '../', current: 'docs', body: docShell(id, body.replace(/\{\{app\}\}/g, '../../index.html#/')) })]);
}
let stale = 0;
for (const [f, html] of out) {
  if (check) { if (!fs.existsSync(f) || fs.readFileSync(f, 'utf8') !== html) { console.log(`✗ à régénérer : ${path.relative(ROOT, f)}`); stale++; } }
  else { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, html); }
}
if (check) { console.log(stale ? `${stale} page(s) à régénérer : node tools/build-site.js` : `✓ site à jour (${out.length} pages)`); process.exit(stale ? 1 : 0); }
console.log(`Site Arbor : ${out.length} pages écrites dans site/`);
