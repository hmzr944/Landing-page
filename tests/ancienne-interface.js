/* À charger en tête des suites qui décrivent l'interface d'avant la V2 (huit espaces, barre en pastille, cartes de l'accueil…).
   Elle reste disponible avec ?flags=-v2 : ces suites prouvent qu'elle marche toujours. La V2 est couverte par tests/v2.js.
   L'interrupteur est coupé à la source (js/flags.js servi avec v2: false), car beaucoup de suites vident localStorage. */
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');
const corps = fs.readFileSync(path.resolve(__dirname, '../js/flags.js'), 'utf8').replace('v2: true,', 'v2: false,');
if (!/\bv2: false,/.test(corps)) throw new Error('ancienne-interface : interrupteur « v2 » introuvable dans js/flags.js');
const couper = (ctx) => ctx.route(/\/js\/flags\.js(\?|$)/, (r) => r.fulfill({ status: 200, contentType: 'text/javascript', body: corps }));
const lancer = chromium.launch.bind(chromium);
chromium.launch = async (...a) => {
  const b = await lancer(...a), nouveau = b.newContext.bind(b);
  b.newContext = async (...o) => { const c = await nouveau(...o); await couper(c); return c; };
  b.newPage = async (...o) => { const c = await b.newContext(...o); const p = await c.newPage(); p.on('close', () => c.close().catch(() => {})); return p; };
  return b;
};
console.log('– interface d’avant la V2 (interrupteur v2 coupé)');
