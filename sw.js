/* Service worker d'Arbor : l'application fonctionne hors connexion.
   Fichiers de l'app : réseau d'abord (pour les mises à jour), cache en secours.
   Bibliothèques des CDN (polices Fontshare, icônes, pdf.js) : cache d'abord. */
const VERSION = 'arbor-v85-parcours';
const SHELL = [
  './', './index.html', './styles.css', './styles-v2.css', './styles-v3.css', './styles-web.css', './styles-arbor.css', './assets/fonts/schibsted-grotesk-latin-wght-normal.woff2', './assets/phosphor/regular/style.css', './assets/phosphor/regular/Phosphor.woff2', './assets/phosphor/fill/style.css', './assets/phosphor/fill/Phosphor-Fill.woff2', './manifest.webmanifest',
  './js/flags.js', './js/srs.js', './js/store.js', './js/db.js', './js/sync-core.js', './js/sync.js', './js/pedagogie/moteur.js', './js/pedagogie/actif.js', './js/pedagogie/mesure.js', './js/mesure-ui.js', './js/anim.js', './js/charts.js', './js/scene3d.js', './js/intro.js', './assets/intro/feuilles.webp', './assets/intro/experience.webp', './assets/intro/arbre.webp', './js/tutor.js', './js/org.js', './js/org-docs.js', './js/evidence.js', './js/adaptive.js', './js/org-insight.js', './js/org-learn.js', './js/org-engines.js', './js/feedback.js', './js/org-shell.js', './js/org-changes.js', './js/desk2.js', './js/textpdf.js', './js/league.js', './js/org-hub.js', './js/org-setup.js', './js/org-discover.js', './js/org-desk.js', './js/org-sandbox.js', './js/org-access.js', './js/org-onboarding.js', './js/markdown.js', './js/fx.js', './js/trophies.js', './js/pousse-dex.js', './js/lesson.js', './js/pedagogie/fiche-empreinte.js', './js/pedagogie/chevauchement.js', './js/pedagogie/fiche-validateur.js', './js/pedagogie/correction.js', './js/pedagogie/parcours.js', './js/learn.js', './js/universel.js', './js/spaces.js', './js/desktop.js', './js/surfaces.js', './js/cernes.js', './assets/fiches/demo-levier.json', './js/mastery.js', './js/insight.js', './js/explore.js', './js/dialogue.js', './js/onboarding.js', './js/journey.js', './js/welcome.js', './js/motion.js', './assets/pousse-grow.json', './js/doc-classify.js', './js/pdf-import.js', './js/ai.js', './js/course.js', './js/storm.js', './js/local-ai.js',
  './js/mascot.js', './js/pwa.js', './js/partage.js', './js/billing.js', './js/visuels.js', './js/v2.js', './js/app.js', './js/v3-app.js',
  './icons/icon-192.png', './icons/icon-512.png',
];
const CDN = ['api.fontshare.com', 'cdn.fontshare.com', 'unpkg.com', 'cdnjs.cloudflare.com'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.hostname.endsWith('supabase.co') || url.hostname.endsWith('wikipedia.org')) return; // jamais en cache
  if (CDN.includes(url.hostname)) {
    e.respondWith(caches.match(req).then((hit) => hit || fetch(req).then((res) => {
      if (res.ok || res.type === 'opaque') { const copy = res.clone(); caches.open(VERSION).then((c) => c.put(req, copy)); }
      return res;
    })));
    return;
  }
  if (url.origin === location.origin) {
    e.respondWith(fetch(req, { cache: 'no-cache' }).then((res) => {
      if (res.ok) { const copy = res.clone(); caches.open(VERSION).then((c) => c.put(req, copy)); }
      return res;
    }).catch(() => caches.match(req).then((hit) => hit || caches.match('./index.html'))));
  }
});
