/* Assemble chaque fonction Supabase en UN SEUL fichier, à coller dans l'éditeur du tableau de bord
   (Edge Functions → la fonction → Code → index.ts). Les imports relatifs sont retirés, les fichiers mis bout à bout
   dans l'ordre des dépendances. Résultat : deploy/billing.ts (régénérés, ne pas modifier à la main).
   Lancer depuis la racine du dépôt :  node tools/bundle-functions.js */
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const FUNCS = {
  billing: ['stripe.ts', 'billing.ts', 'index.ts'],
};
fs.mkdirSync(path.join(ROOT, 'deploy'), { recursive: true });
for (const [name, files] of Object.entries(FUNCS)) {
  const npm = new Set(), parts = [];
  for (const f of files) {
    let src = fs.readFileSync(path.join(ROOT, 'supabase/functions', name, f), 'utf8');
    // imports relatifs retirés (y compris sur plusieurs lignes) ; imports npm:/jsr: regroupés en tête
    // [^;] : une instruction import ne déborde jamais sur la suivante
    src = src.replace(/^import\s[^;]*?from\s+["'](?:npm|jsr):[^"']+["'];?[ \t]*$/gm, (m) => { npm.add(m.trim()); return ''; });
    src = src.replace(/^import\s[^;]*?from\s+["']\.\/[^"']+["'];?[ \t]*$/gm, '');
    parts.push(`// ===== ${f} =====\n${src.trim()}\n`);
  }
  const out = `// Fonction Supabase « ${name} » en un seul fichier, générée par tools/bundle-functions.js depuis supabase/functions/${name}/.\n// À coller tel quel dans le tableau de bord Supabase. Ne pas modifier ici : modifier les sources puis régénérer.\n${[...npm].join('\n')}\n\n${parts.join('\n')}`;
  fs.writeFileSync(path.join(ROOT, 'deploy', `${name}.ts`), out);
  console.log(`deploy/${name}.ts : ${out.split('\n').length} lignes`);
}
