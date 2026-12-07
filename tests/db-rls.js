/* Cloisonnement des organisations (migration 003) sur un vrai PostgreSQL, avec les règles d'accès (RLS).
   Démarre un PostgreSQL temporaire (binaires PostgreSQL 16 requis), applique le bouchon Supabase puis les migrations,
   et joue chaque scénario sous l'identité d'un utilisateur connecté (rôle « authenticated » + jeton simulé).
   Lancer depuis la racine du dépôt :  node tests/db-rls.js
   Ce qui n'est PAS couvert ici : le module Storage de Supabase (politiques des fichiers), testé seulement sur le vrai projet. */
const { execFileSync, spawnSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const BIN = ['/usr/lib/postgresql/16/bin', '/usr/lib/postgresql/17/bin', '/usr/lib/postgresql/15/bin'].find((d) => fs.existsSync(path.join(d, 'initdb')));
if (!BIN) { console.log('– PostgreSQL introuvable : tests de base de données NON VÉRIFIÉS (non exécutés)'); process.exit(process.env.CI ? 1 : 0); } // en CI, PostgreSQL doit être là : son absence est un échec

let failed = 0;
const check = (name, ok, extra = '') => { console.log(`${ok ? '✓' : '✗'} ${name}${extra ? ' : ' + extra : ''}`); if (!ok) failed++; };

// PostgreSQL refuse de tourner en root : on utilise l'utilisateur « postgres » si besoin
const asRoot = process.getuid && process.getuid() === 0;
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'arbor-db-'));
const run = (cmd, args) => {
  if (asRoot) { fs.chownSync(dir, Number(execFileSync('id', ['-u', 'postgres']).toString()), Number(execFileSync('id', ['-g', 'postgres']).toString())); return execFileSync('su', ['postgres', '-c', [cmd, ...args].map((a) => `'${a}'`).join(' ')], { stdio: 'pipe' }); }
  return execFileSync(cmd, args, { stdio: 'pipe' });
};
const PORT = String(54000 + Math.floor(Math.random() * 900));
run(path.join(BIN, 'initdb'), ['-D', path.join(dir, 'data'), '-U', 'postgres', '--auth=trust']);
run(path.join(BIN, 'pg_ctl'), ['-D', path.join(dir, 'data'), '-o', `-p ${PORT} -k ${dir} -c listen_addresses=`, '-l', path.join(dir, 'log'), '-w', 'start']);
const stop = () => { try { run(path.join(BIN, 'pg_ctl'), ['-D', path.join(dir, 'data'), '-m', 'fast', 'stop']); } catch (e) { /* déjà arrêté */ } };
process.on('exit', stop);

function psql(sql) {
  const r = spawnSync('psql', ['-h', dir, '-p', PORT, '-U', 'postgres', '-d', 'postgres', '-v', 'ON_ERROR_STOP=1', '-At', '-F', '|', '-q'], { input: sql, encoding: 'utf8', env: { ...process.env, PGOPTIONS: '-c client_min_messages=warning' } });
  return { ok: r.status === 0, out: (r.stdout || '').trim(), err: (r.stderr || '').trim() };
}
const file = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
// Une requête sous l'identité d'un utilisateur connecté (comme l'API REST de Supabase avec son jeton)
function as(user, sql) {
  const claims = JSON.stringify({ sub: user.id, email: user.email, role: 'authenticated' }).replace(/'/g, "''");
  return psql(`begin; set local role authenticated; select set_config('request.jwt.claims', '${claims}', true) \\g /dev/null\n${sql}\ncommit;`);
}
const asService = (sql) => psql(`begin; set local role service_role;\n${sql}\ncommit;`);

// ---------- Mise en place ----------
for (const f of ['tests/db/supabase-stub.sql', 'supabase/migrations/001_tutor.sql', 'supabase/migrations/002_generation.sql', 'supabase/migrations/003_organizations.sql', 'supabase/migrations/004_org_space.sql', 'supabase/migrations/005_documents.sql', 'supabase/migrations/006_diagnostic_scenarios.sql']) {
  const r = psql(file(f));
  check(`M ${path.basename(f)} s'applique`, r.ok, r.err.slice(0, 300));
  if (!r.ok) process.exit(1);
}
const again = psql(file('supabase/migrations/003_organizations.sql'));
check('M0 la migration 003 peut être rejouée sans erreur', again.ok, again.err.slice(0, 300));

const U = (n, email) => ({ id: `00000000-0000-0000-0000-00000000000${n}`, email });
const alice = U(1, 'alice@magasin-a.fr'), bob = U(2, 'bob@magasin-a.fr'), carla = U(3, 'carla@magasin-b.fr'), dan = U(4, 'dan@ailleurs.fr'), eve = U(5, 'eve@magasin-a.fr');
psql(`insert into auth.users values ${[alice, bob, carla, dan, eve].map((u) => `('${u.id}', '${u.email}')`).join(',')};`);

// ---------- Organisations ----------
const orgA = as(alice, `select public.create_organization('Magasin A', 'retail');`).out;
const orgB = as(carla, `select public.create_organization('Magasin B', 'retail');`).out;
check('O1 un utilisateur connecté crée son organisation et en devient administrateur', /^[0-9a-f-]{36}$/.test(orgA) && as(alice, `select role from public.memberships where org_id = '${orgA}';`).out === 'admin');
check('O2 un anonyme ne peut pas créer d’organisation', !psql(`set role anon; select public.create_organization('X');`).ok);
check('O3 chacun ne voit que ses organisations', as(alice, 'select name from public.organizations;').out === 'Magasin A' && as(carla, 'select name from public.organizations;').out === 'Magasin B' && as(dan, 'select count(*) from public.organizations;').out === '0');
check('O4 écrire directement dans les organisations ou les membres est impossible', !as(dan, `insert into public.memberships (org_id, user_id, role) values ('${orgA}', '${dan.id}', 'admin');`).ok && !as(dan, `insert into public.organizations (name, created_by) values ('Pirate', '${dan.id}');`).ok);

// ---------- Invitations ----------
const tok = as(alice, `select public.create_invitation('${orgA}', 'Bob@Magasin-A.fr', 'member');`).out;
check('I1 l’administrateur invite par e-mail ; seule l’empreinte du jeton est stockée', tok.length === 48 && psql(`select count(*) from public.invitations where token_hash = '${tok}';`).out === '0');
check('I2 un non-administrateur ne peut pas inviter', !as(dan, `select public.create_invitation('${orgA}', 'x@y.fr');`).ok);
check('I3 l’invitation est refusée pour une autre adresse e-mail', /autre adresse/.test(as(dan, `select public.accept_invitation('${tok}');`).err));
check('I4 la bonne personne accepte et devient membre', as(bob, `select public.accept_invitation('${tok}');`).out === orgA && as(bob, `select role from public.memberships where org_id = '${orgA}' and user_id = '${bob.id}';`).out === 'member');
check('I5 une invitation ne sert qu’une fois', !as(bob, `select public.accept_invitation('${tok}');`).ok);
const tokMgr = as(alice, `select public.create_invitation('${orgA}', 'eve@magasin-a.fr', 'manager');`).out;
as(eve, `select public.accept_invitation('${tokMgr}');`);
check('I6 un manager ne peut pas inviter un administrateur', /administrateur/.test(as(eve, `select public.create_invitation('${orgA}', 'z@a.fr', 'admin');`).err));
check('I7 un membre ne voit pas les invitations', as(bob, 'select count(*) from public.invitations;').out === '0' && as(eve, 'select count(*) from public.invitations;').out === '2');

// ---------- Sources et connaissances ----------
const src = as(alice, `insert into public.sources (org_id, title, created_by) values ('${orgA}', 'Fiche produit Vélo X', '${alice.id}') returning id;`).out;
const ver = as(alice, `insert into public.source_versions (org_id, source_id, version, storage_path, checksum, uploaded_by) values ('${orgA}', '${src}', 1, '${orgA}/velo-x-v1.pdf', 'abc', '${alice.id}') returning id;`).out;
check('S1 l’équipe de contenu ajoute une source et sa version', /^[0-9a-f-]{36}$/.test(src) && /^[0-9a-f-]{36}$/.test(ver));
check('S2 un membre ne peut pas ajouter de source', !as(bob, `insert into public.sources (org_id, title, created_by) values ('${orgA}', 'X', '${bob.id}');`).ok);
check('S3 impossible d’écrire dans une autre organisation en donnant son org_id', !as(carla, `insert into public.sources (org_id, title, created_by) values ('${orgA}', 'Intrusion', '${carla.id}');`).ok);
check('S4 une version ne peut pas être rattachée à la source d’une autre organisation', !as(carla, `insert into public.source_versions (org_id, source_id, version, uploaded_by) values ('${orgB}', '${src}', 2, '${carla.id}');`).ok);
check('S5 le chemin du fichier doit être dans le dossier de l’organisation', !as(alice, `insert into public.source_versions (org_id, source_id, version, storage_path, uploaded_by) values ('${orgA}', '${src}', 2, '${orgB}/vole.pdf', '${alice.id}');`).ok);

const k1 = as(alice, `insert into public.knowledge_nodes (org_id, source_version_id, kind, title, body, quote, page, confidence, created_by) values ('${orgA}', '${ver}', 'produit', 'Autonomie du Vélo X', 'Batterie 500 Wh, 80 km.', 'autonomie de 80 km', 2, 0.82, '${alice.id}') returning id;`).out;
const k2 = as(alice, `insert into public.knowledge_nodes (org_id, source_version_id, kind, title, body, quote, page, created_by) values ('${orgA}', '${ver}', 'sensible', 'Retour d’une batterie endommagée', 'Ne jamais recharger, isoler, appeler le SAV.', 'ne jamais recharger', 3, '${alice.id}') returning id;`).out;
{ const k = as(alice, `select status, page, source_version_id = '${ver}', quote from public.knowledge_nodes where id = '${k1}';`); check('K1 une connaissance garde sa source, sa version, sa page, son extrait et arrive « proposée »', k.out === 'propose|2|t|autonomie de 80 km', k.out + k.err); }
check('K2 un membre ne voit pas les connaissances non validées', as(bob, 'select count(*) from public.knowledge_nodes;').out === '0');
check('K3 le statut ne se change pas directement', !as(alice, `update public.knowledge_nodes set status = 'valide' where id = '${k1}';`).ok);
as(alice, `select public.set_knowledge_status('${k1}', 'valide');`);
check('K4 validée par la fonction contrôlée : visible du membre, avec qui l’a validée', as(bob, 'select title from public.knowledge_nodes;').out === 'Autonomie du Vélo X' && as(alice, `select validated_by from public.knowledge_nodes where id = '${k1}';`).out === alice.id);
// un expert ne valide pas une information sensible
const tokExp = as(alice, `select public.create_invitation('${orgA}', 'dan@ailleurs.fr', 'expert');`).out;
as(dan, `select public.accept_invitation('${tokExp}');`);
check('K5 une information sensible ne peut pas être validée par un expert', /accès refusé/.test(as(dan, `select public.set_knowledge_status('${k2}', 'valide');`).err));
check('K6 mais par un manager, oui', as(eve, `select public.set_knowledge_status('${k2}', 'valide');`).ok);
as(alice, `update public.knowledge_nodes set body = 'Batterie 625 Wh, 100 km.' where id = '${k1}';`);
check('K7 modifier le texte d’une connaissance validée la remet « à revalider »', as(alice, `select status || '|' || coalesce(validated_by::text, '-') from public.knowledge_nodes where id = '${k1}';`).out === 'a_revalider|-');
check('K8 l’autre organisation ne voit rien des sources, versions et connaissances', as(carla, 'select (select count(*) from public.sources) + (select count(*) from public.source_versions) + (select count(*) from public.knowledge_nodes);').out === '0');

// ---------- Compétences ----------
const sk = as(alice, `insert into public.skills (org_id, name, created_by) values ('${orgA}', 'Conseiller un vélo électrique', '${alice.id}') returning id;`).out;
check('C1 une compétence se relie à une connaissance de la même organisation', as(alice, `insert into public.skill_knowledge (org_id, skill_id, knowledge_id) values ('${orgA}', '${sk}', '${k1}');`).ok);
const kB = (() => { const s = as(carla, `insert into public.sources (org_id, title, created_by) values ('${orgB}', 'Doc B', '${carla.id}') returning id;`).out; const v = as(carla, `insert into public.source_versions (org_id, source_id, version, uploaded_by) values ('${orgB}', '${s}', 1, '${carla.id}') returning id;`).out; return as(carla, `insert into public.knowledge_nodes (org_id, source_version_id, kind, title, created_by) values ('${orgB}', '${v}', 'concept', 'Secret B', '${carla.id}') returning id;`).out; })();
check('C2 impossible de relier une compétence à une connaissance d’une autre organisation', !as(alice, `insert into public.skill_knowledge (org_id, skill_id, knowledge_id) values ('${orgA}', '${sk}', '${kB}');`).ok);

// ---------- Preuves ----------
check('P1 un utilisateur ne peut pas écrire de preuve lui-même (pas de résultat falsifié)', !as(bob, `insert into public.evidence_events (org_id, user_id, activity, outcome, evaluator) values ('${orgA}', '${bob.id}', 'simulation', 'juste', 'ia');`).ok);
const ev = asService(`insert into public.evidence_events (org_id, user_id, knowledge_id, skill_id, activity, outcome, confidence, source_version_id, evaluator, detail) values ('${orgA}', '${bob.id}', '${k1}', '${sk}', 'simulation', 'faux', 'reflexe', '${ver}', 'ia', '{"extrait":"Il fait 120 km."}') returning id;`);
check('P2 le serveur enregistre une preuve reliée à la connaissance, à la compétence et à la version du document', ev.ok, ev.err);
check('P3 une preuve ne peut pas viser une personne qui n’est pas membre', !asService(`insert into public.evidence_events (org_id, user_id, activity, outcome, evaluator) values ('${orgA}', '${carla.id}', 'diagnostic', 'juste', 'regle');`).ok);
check('P4 une preuve ne peut pas viser une connaissance d’une autre organisation', !asService(`insert into public.evidence_events (org_id, user_id, knowledge_id, activity, outcome, evaluator) values ('${orgA}', '${bob.id}', '${kB}', 'diagnostic', 'juste', 'regle');`).ok);
check('P5 une preuve ne se modifie pas, même par le serveur', /ne se modifie pas/.test(asService(`update public.evidence_events set outcome = 'juste';`).err));
check('P6 une preuve ne se supprime pas sans effacement autorisé', /ne se supprime pas/.test(asService('delete from public.evidence_events;').err));
check('P7 le collaborateur voit ses propres preuves', as(bob, 'select outcome || confidence from public.evidence_events;').out === 'fauxreflexe');
check('P8 le manager et l’administrateur de l’organisation les voient', as(eve, 'select count(*) from public.evidence_events;').out === '1' && as(alice, 'select count(*) from public.evidence_events;').out === '1');
check('P9 un expert ne voit pas les preuves des autres', as(dan, 'select count(*) from public.evidence_events;').out === '0');
check('P10 l’autre organisation ne voit aucune preuve', as(carla, 'select count(*) from public.evidence_events;').out === '0');
const ev2 = asService(`insert into public.evidence_events (org_id, user_id, activity, outcome, evaluator) values ('${orgB}', '${carla.id}', 'diagnostic', 'juste', 'regle') returning id;`);
check('P11 le manager de A ne voit pas les preuves de B, même en filtrant sur B', ev2.ok && as(eve, `select count(*) from public.evidence_events where org_id = '${orgB}';`).out === '0');
check('P12 l’effacement autorisé (RGPD) fonctionne pour le serveur', asService(`set local arbor.erasure = 'on'; delete from public.evidence_events where org_id = '${orgB}';`).ok);

// ---------- Plusieurs contextes : une même personne dans deux organisations ----------
{
  const t = as(carla, `select public.create_invitation('${orgB}', 'dan@ailleurs.fr', 'member');`).out;
  as(dan, `select public.accept_invitation('${t}');`);
  asService(`insert into public.evidence_events (org_id, user_id, activity, outcome, evaluator) values ('${orgB}', '${dan.id}', 'diagnostic', 'partiel', 'regle');`);
  check('X1 une personne membre de deux organisations voit ses deux organisations et ses propres preuves', as(dan, 'select count(distinct org_id) from public.evidence_events;').out === '1' && as(dan, 'select count(*) from public.organizations;').out === '2');
  check('X2 le manager de A ne voit rien de ce que cette personne fait dans B', as(eve, `select count(*) from public.evidence_events where user_id = '${dan.id}';`).out === '0');
  check('X3 la manager de B ne voit rien de A, même pour une personne commune', as(carla, `select count(*) from public.evidence_events where org_id = '${orgA}';`).out === '0' && as(carla, 'select count(*) from public.knowledge_nodes where org_id <> \'' + orgB + '\';').out === '0');
}

// ---------- Membres et audit ----------
check('R1 un membre ne voit que sa propre appartenance', as(bob, 'select count(*) from public.memberships;').out === '1');
check('R2 le dernier administrateur ne peut pas se retirer ses droits', /au moins un administrateur/.test(as(alice, `select public.set_member('${orgA}', '${alice.id}', 'member');`).err));
check('R3 un membre suspendu ne voit plus rien de l’organisation', as(alice, `select public.set_member('${orgA}', '${bob.id}', 'member', 'suspended');`).ok && as(bob, 'select (select count(*) from public.organizations) + (select count(*) from public.knowledge_nodes);').out === '0');
const audit = as(alice, 'select string_agg(action, \',\' order by id) from public.audit_logs;').out;
check('R4 les opérations sensibles sont journalisées', ['organisation.creee', 'invitation.creee', 'invitation.acceptee', 'connaissance.valide', 'membre.modifie'].every((a) => audit.includes(a)), audit);
check('R5 seul l’administrateur lit le journal ; l’autre organisation ne voit pas le journal de A', as(eve, 'select count(*) from public.audit_logs;').out === '0' && !as(carla, 'select action from public.audit_logs;').out.includes('Magasin A') && as(carla, `select count(*) from public.audit_logs where org_id = '${orgA}';`).out === '0');
check('R6 le rôle anonyme n’a accès à aucune table Business', !psql('set role anon; select * from public.organizations;').ok && !psql('set role anon; select * from public.evidence_events;').ok);

// ---------- Étape C : espaces de la personne, e-mail des membres, annulation d'invitation (004) ----------
{
  const again4 = psql(file('supabase/migrations/004_org_space.sql'));
  check('E0 la migration 004 peut être rejouée sans erreur', again4.ok, again4.err.slice(0, 200));
  check('E1 chacun liste ses propres espaces avec son rôle', as(dan, 'select string_agg(name || \':\' || role, \',\' order by name) from public.my_organizations();').out === 'Magasin A:expert,Magasin B:member' && as(carla, 'select count(*) from public.my_organizations();').out === '1');
  check('E2 un anonyme ne peut pas lister d’espaces', !psql('set role anon; select * from public.my_organizations();').ok);
  const tk = as(alice, `select public.create_invitation('${orgA}', 'new@magasin-a.fr', 'member');`).out;
  const newU = U(6, 'new@magasin-a.fr'); psql(`insert into auth.users values ('${newU.id}', '${newU.email}');`);
  as(newU, `select public.accept_invitation('${tk}');`);
  check('E3 l’e-mail du membre vient de son jeton de connexion, et l’administrateur le voit', as(alice, `select email from public.memberships where user_id = '${newU.id}';`).out === 'new@magasin-a.fr');
  check('E4 un membre ne voit pas l’e-mail des autres', as(newU, 'select count(*) from public.memberships;').out === '1');
  const inv = as(alice, `select public.create_invitation('${orgA}', 'oubli@magasin-a.fr', 'member');`);
  const invId = as(alice, "select id from public.invitations where email = 'oubli@magasin-a.fr';").out;
  check('E5 l’empreinte du jeton n’est plus lisible, même par l’administrateur', !as(alice, 'select token_hash from public.invitations;').ok && inv.ok);
  check('E6 un membre ne peut pas annuler une invitation', /accès refusé/.test(as(newU, `select public.revoke_invitation('${invId}');`).err));
  check('E7 l’administrateur annule une invitation non utilisée, c’est journalisé', as(alice, `select public.revoke_invitation('${invId}');`).ok && as(alice, "select count(*) from public.audit_logs where action = 'invitation.annulee';").out === '1');
  check('E8 une invitation déjà utilisée ne s’annule pas', /déjà utilisée/.test(as(alice, `select public.revoke_invitation((select id from public.invitations where email = 'new@magasin-a.fr'));`).err));
}

// ---------- Étape D : documents et versions (005) ----------
{
  check('D0 la migration 005 peut être rejouée sans erreur', psql(file('supabase/migrations/005_documents.sql')).ok);
  const r = as(dan, `select source_id || '|' || version_id || '|' || version || '|' || storage_path from public.add_source('${orgA}', 'Fiche produit Vélo Y', 'sha-1', 4);`);
  const [sid, vid, vn, spath] = r.out.split('|');
  check('D1 un expert ajoute un document : version 1, fichier dans le dossier privé de l’organisation', r.ok && vn === '1' && spath === `${orgA}/${sid}/v1.pdf`, r.err);
  check('D2 un collaborateur ne peut pas ajouter de document', /accès refusé/.test(as(bob, `select * from public.add_source('${orgA}', 'X', 'h');`).err));
  check('D3 une autre organisation ne peut pas ajouter de document chez A', /accès refusé/.test(as(carla, `select * from public.add_source('${orgA}', 'X', 'h');`).err));
  check('D4 une version identique (même empreinte) est refusée', /inchangé/.test(as(dan, `select * from public.add_version('${sid}', 'sha-1');`).err));
  const v2 = as(dan, `select version || '|' || storage_path from public.add_version('${sid}', 'sha-2', 5);`).out;
  check('D5 une nouvelle version prend le numéro suivant et met à jour le document', v2 === `2|${orgA}/${sid}/v2.pdf` && as(dan, `select current_version from public.sources where id = '${sid}';`).out === '2', v2);
  check('D6 la manager de B ne peut pas ajouter de version à un document de A', /accès refusé/.test(as(carla, `select * from public.add_version('${sid}', 'sha-3');`).err));
  check('D7 l’ajout de document et de version est journalisé', as(alice, "select count(*) from public.audit_logs where action in ('document.ajoute', 'document.version');").out === '2');
  check('D8 le journal des appels accepte la tâche « extraire »', psql(`insert into public.ai_calls (user_id, mode, model) values ('${bob.id}', 'extraire', 'm');`).ok);
  check('D9 une connaissance extraite se rattache à la version, en « proposée »', as(dan, `insert into public.knowledge_nodes (org_id, source_version_id, kind, title, body, quote, page, confidence, created_by) values ('${orgA}', '${vid}', 'produit', 'Autonomie', 'Le vélo Y roule 90 km.', 'roule 90 km', 2, 0.7, '${dan.id}') returning status;`).out === 'propose');
}

// ---------- Étapes E-G : diagnostic et Client Mystère (006) ----------
{
  check('M0 la migration 006 peut être rejouée sans erreur', psql(file('supabase/migrations/006_diagnostic_scenarios.sql')).ok);
  const kk = as(alice, `select id from public.knowledge_nodes where org_id = '${orgA}' limit 1;`).out;
  const ins = asService(`insert into public.diagnostic_items (org_id, user_id, session_id, knowledge_id, question, options, correct) values ('${orgA}', '${bob.id}', gen_random_uuid(), '${kk}', 'Q ?', '["a","b","c"]', 1) returning id;`);
  check('M1 le serveur enregistre une question de diagnostic', ins.ok, ins.err);
  check('M2 la bonne réponse d’un diagnostic n’est lisible par personne depuis le navigateur (même la personne interrogée)', !as(bob, 'select correct from public.diagnostic_items;').ok && !as(alice, 'select * from public.diagnostic_items;').ok);
  check('M3 un utilisateur ne peut pas écrire une question ou une réponse', !as(bob, `insert into public.diagnostic_items (org_id, user_id, session_id, knowledge_id, question, options, correct) values ('${orgA}', '${bob.id}', gen_random_uuid(), '${kk}', 'Q', '[]', 0);`).ok);
  const sc = asService(`insert into public.scenario_sessions (org_id, user_id, spec, state, debrief) values ('${orgA}', '${bob.id}', '{"secret":"besoin caché"}', '{}', '{"score":3}') returning id;`);
  check('M4 le serveur enregistre une partie de Client Mystère', sc.ok, sc.err);
  check('M5 la personne voit sa partie et son débrief, mais pas la fiche secrète du client', as(bob, 'select count(*) from public.scenario_sessions;').out === '1' && !as(bob, 'select spec from public.scenario_sessions;').ok && as(bob, "select debrief->>'score' from public.scenario_sessions;").out === '3');
  check('M6 la manager de l’organisation voit la partie ; l’expert et l’autre organisation non', as(eve, 'select count(*) from public.scenario_sessions;').out === '1' && as(dan, 'select count(*) from public.scenario_sessions;').out === '0' && as(carla, 'select count(*) from public.scenario_sessions;').out === '0');
  check('M7 personne ne modifie une partie depuis le navigateur', !as(bob, "update public.scenario_sessions set status = 'termine';").ok);
  check('M8 une partie ne peut pas viser une personne extérieure à l’organisation', !asService(`insert into public.scenario_sessions (org_id, user_id, spec, state) values ('${orgA}', '${carla.id}', '{}', '{}');`).ok);
  check('M9 le journal des appels accepte les nouvelles tâches', psql(`insert into public.ai_calls (user_id, mode, model) values ('${dan.id}', 'mystere', 'm'), ('${dan.id}', 'diagnostic', 'm'), ('${dan.id}', 'competences', 'm');`).ok);
}

// ---------- Onboarding, espaces, équipes, invitations v2 (007), appliquée sur une base déjà en service ----------
{
  const m7 = psql(file('supabase/migrations/007_onboarding_workspaces.sql'));
  check('W0 la migration 007 s’applique sur la base existante', m7.ok, m7.err.slice(0, 300));
  check('W0b la migration 007 peut être rejouée sans erreur', psql(file('supabase/migrations/007_onboarding_workspaces.sql')).ok);
  // Profil : chacun le sien
  check('W1 chacun crée et lit son profil', as(bob, `insert into public.profiles (user_id, display_name, onboarding) values ('${bob.id}', 'Bob', '{"workspace":"business"}');`).ok && as(bob, 'select display_name from public.profiles;').out === 'Bob');
  check('W2 personne ne lit ni n’écrit le profil d’un autre', as(alice, 'select count(*) from public.profiles;').out === '0' && !as(alice, `insert into public.profiles (user_id) values ('${bob.id}');`).ok && as(alice, `update public.profiles set display_name = 'X' where user_id = '${bob.id}' returning 1;`).out === '');
  check('W3 un anonyme n’a pas accès aux profils', !psql('set role anon; select * from public.profiles;').ok);
  check('W4 le profil ne peut pas devenir un fourre-tout', !as(bob, `update public.profiles set onboarding = (select jsonb_object_agg(g::text, repeat('x', 100)) from generate_series(1, 80) g);`).ok);
  // Organisation : informations, propriétaire
  const orgC = as(dan, "select public.create_organization('Restaurant C', 'Hôtellerie et restauration', '11-50', 'France', 'fr');").out;
  check('W5 création avec taille, pays et langue', /^[0-9a-f-]{36}$/.test(orgC) && as(dan, `select size || '|' || country || '|' || language from public.organizations where id = '${orgC}';`).out === '11-50|France|fr');
  check('W6 l’ancienne création à deux informations marche toujours', /^[0-9a-f-]{36}$/.test(as(dan, "select public.create_organization('Atelier D', 'Industrie');").out));
  check('W7 l’administrateur enregistre objectifs et progression de l’assistant (fusionnée)', as(dan, `select public.update_organization('${orgC}', p_goals => array['procedures','vente'], p_setup => '{"step":2}');`).ok && as(dan, `select public.update_organization('${orgC}', p_setup => '{"units":true}');`).ok && as(dan, `select (setup->>'step') || (setup->>'units') || cardinality(goals) from public.organizations where id = '${orgC}';`).out === '2true2');
  check('W8 un non-administrateur ne modifie pas l’organisation', /accès refusé/.test(as(alice, `select public.update_organization('${orgC}', p_name => 'Pirate');`).err) && /accès refusé/.test(as(bob, `select public.update_organization('${orgA}', p_name => 'Pirate');`).err));
  check('W9 mes espaces indiquent le propriétaire', as(dan, `select owner from public.my_organizations() where id = '${orgC}';`).out === 't' && as(alice, `select owner from public.my_organizations() where id = '${orgA}';`).out === 't');
  // Équipes
  const shop = as(dan, `select public.save_unit('${orgC}', 'etablissement', 'Lyon Bellecour');`).out;
  const team = as(dan, `select public.save_unit('${orgC}', 'equipe', 'Salle', p_parent => '${shop}');`).out;
  check('W10 l’administrateur crée établissements et équipes', /^[0-9a-f-]{36}$/.test(shop) && /^[0-9a-f-]{36}$/.test(team));
  check('W11 deux équipes ne portent pas le même nom', /existe déjà/.test(as(dan, `select public.save_unit('${orgC}', 'equipe', 'Salle');`).err));
  check('W12 une autre organisation ne voit pas ces équipes et ne peut pas en créer', as(alice, 'select count(*) from public.org_units;').out === '0' && /accès refusé/.test(as(alice, `select public.save_unit('${orgC}', 'equipe', 'Pirates');`).err));
  check('W13 une équipe ne peut pas avoir pour parent une équipe d’une autre organisation', !as(alice, `select public.save_unit('${orgA}', 'equipe', 'Croisée', p_parent => '${shop}');`).ok);
  // Invitations v2
  const tw = as(dan, `select public.create_invitation('${orgC}', 'Carla@Magasin-B.fr', 'member', '${team}');`).out;
  check('W14 invitation rattachée à une équipe', tw.length === 48);
  check('W15 aperçu avant connexion : organisation, rôle, équipe, adresse masquée, statut', psql(`set role anon; select org_name || '|' || role || '|' || unit || '|' || email_hint || '|' || status from public.invitation_preview('${tw}');`).out === 'Restaurant C|member|Salle|ca•••@magasin-b.fr|valide');
  check('W16 un faux jeton ne révèle rien', psql("set role anon; select count(*) from public.invitation_preview('" + 'f'.repeat(48) + "');").out === '0');
  check('W17 l’invitation acceptée place la personne dans son équipe', as(carla, `select public.accept_invitation('${tw}');`).out === orgC && as(carla, `select unit from public.my_organizations() where id = '${orgC}';`).out === 'Salle');
  check('W18 rouvrir le même lien quand on est déjà membre ramène à l’organisation', as(carla, `select public.accept_invitation('${tw}');`).out === orgC);
  check('W19 le lien déjà utilisé est refusé à une autre personne, et l’aperçu dit « utilisée »', /déjà utilisée/.test(as(dan, `select public.accept_invitation('${tw}');`).err) && psql(`set role anon; select status from public.invitation_preview('${tw}');`).out === 'utilisee');
  check('W20 on n’invite pas quelqu’un qui est déjà membre', /déjà partie/.test(as(dan, `select public.create_invitation('${orgC}', 'carla@magasin-b.fr');`).err));
  check('W21 on n’invite pas dans une équipe d’une autre organisation', /équipe introuvable/.test(as(alice, `select public.create_invitation('${orgA}', 'x@magasin-a.fr', 'member', '${team}');`).err));
  const t1 = as(dan, `select public.create_invitation('${orgC}', 'serveur@resto.fr');`).out;
  const t2 = as(dan, `select public.create_invitation('${orgC}', 'serveur@resto.fr');`).out;
  check('W22 réinviter la même adresse annule l’invitation précédente', psql(`set role anon; select status from public.invitation_preview('${t1}');`).out === 'annulee' && psql(`set role anon; select status from public.invitation_preview('${t2}');`).out === 'valide');
  const t2id = as(dan, "select id from public.invitations where email = 'serveur@resto.fr' and revoked_at is null;").out;
  check('W23 une invitation annulée reste tracée et son lien dit « annulée »', as(dan, `select public.revoke_invitation('${t2id}');`).ok && psql(`set role anon; select status from public.invitation_preview('${t2}');`).out === 'annulee');
  psql(`insert into auth.users values ('00000000-0000-0000-0000-000000000009', 'serveur@resto.fr');`);
  const srv = U(9, 'serveur@resto.fr');
  check('W24 un lien annulé ne permet pas d’entrer', /annulée/.test(as(srv, `select public.accept_invitation('${t2}');`).err) && as(srv, 'select count(*) from public.my_organizations();').out === '0');
  const t3 = as(dan, `select public.create_invitation('${orgC}', 'serveur@resto.fr');`).out;
  psql(`update public.invitations set expires_at = now() - interval '1 day' where email = 'serveur@resto.fr' and revoked_at is null;`);
  check('W25 un lien expiré est refusé et l’aperçu dit « expirée »', /expirée/.test(as(srv, `select public.accept_invitation('${t3}');`).err) && psql(`set role anon; select status from public.invitation_preview('${t3}');`).out === 'expiree');
  // Rôles et propriétaire
  const tAdm = as(dan, `select public.create_invitation('${orgC}', 'eve@magasin-a.fr', 'admin');`).out;
  as(eve, `select public.accept_invitation('${tAdm}');`);
  check('W26 un administrateur ne peut pas rétrograder ni suspendre le propriétaire', /propriétaire/.test(as(eve, `select public.set_member('${orgC}', '${dan.id}', 'member');`).err) && /propriétaire/.test(as(eve, `select public.set_member('${orgC}', '${dan.id}', 'admin', 'suspended');`).err));
  check('W27 un collaborateur ne change pas son propre rôle', /accès refusé/.test(as(carla, `select public.set_member('${orgC}', '${carla.id}', 'admin');`).err) && as(carla, `select role from public.memberships where org_id = '${orgC}' and user_id = '${carla.id}';`).out === 'member');
  check('W28 un collaborateur ne s’affecte pas lui-même à une équipe', /accès refusé/.test(as(carla, `select public.set_member_unit('${orgC}', '${carla.id}', '${shop}');`).err));
  check('W29 l’administrateur change l’équipe d’un membre', as(eve, `select public.set_member_unit('${orgC}', '${carla.id}', '${shop}');`).ok && as(carla, `select unit from public.my_organizations() where id = '${orgC}';`).out === 'Lyon Bellecour');
  // Parcours collaborateur
  check('W30 le parcours collaborateur est marqué une fois, pour soi seulement', as(carla, `select public.mark_onboarded('${orgC}');`).ok && as(carla, `select onboarded from public.my_organizations() where id = '${orgC}';`).out === 't' && /accès refusé/.test(as(carla, `select public.mark_onboarded('${orgA}');`).err));
  // Compétences
  const skC = as(dan, `insert into public.skills (org_id, name, created_by, importance) values ('${orgC}', 'Accueil client', '${dan.id}', 3) returning id;`).out;
  check('W31 compétence avec importance, rattachée à une équipe', /^[0-9a-f-]{36}$/.test(skC) && as(dan, `insert into public.skill_units (org_id, skill_id, unit_id) values ('${orgC}', '${skC}', '${team}');`).ok);
  check('W32 une compétence ne se rattache pas à l’équipe d’une autre organisation', !as(alice, `insert into public.skill_units (org_id, skill_id, unit_id) values ('${orgA}', '${sk}', '${team}');`).ok);
  check('W33 le manager modifie l’importance ; le collaborateur non', as(dan, `update public.skills set importance = 1 where id = '${skC}' returning importance;`).out === '1' && as(carla, `update public.skills set importance = 3 where id = '${skC}' returning 1;`).out === '');
  check('W34 le collaborateur voit les compétences de son organisation et leurs équipes', as(carla, 'select count(*) from public.skill_units;').out === '1');
  check('W35 le collaborateur ne supprime pas une compétence ; l’administrateur oui', as(carla, `delete from public.skills where id = '${skC}' returning 1;`).out === '' && as(dan, `delete from public.skills where id = '${skC}' returning 1;`).out === '1');
  check('W36 tout est journalisé (organisation, équipes, invitations, membres)', Number(as(dan, `select count(*) from public.audit_logs where org_id = '${orgC}' and action in ('organisation.modifiee', 'unite.enregistree', 'invitation.creee', 'invitation.annulee', 'membre.equipe');`).out) >= 7);
  check('W37 les anciens scénarios tiennent : l’autre organisation ne voit toujours rien', as(carla, `select count(*) from public.organizations where id = '${orgA}';`).out === '0' && as(eve, `select count(*) from public.memberships where org_id = '${orgB}';`).out === '0');
}

// ---------- Les cinq moteurs (008), appliquée sur la base existante ----------
{
  const m8 = psql(file('supabase/migrations/008_engines.sql'));
  check('Y0 la migration 008 s’applique sur la base existante', m8.ok, m8.err.slice(0, 300));
  check('Y0b la migration 008 peut être rejouée sans erreur', psql(file('supabase/migrations/008_engines.sql')).ok);
  const orgC = as(dan, "select id from public.organizations where name = 'Restaurant C';").out;
  const srcC = as(dan, `insert into public.sources (org_id, title, created_by) values ('${orgC}', 'Procédure hygiène', '${dan.id}') returning id;`).out;
  const v1 = as(dan, `insert into public.source_versions (org_id, source_id, version, storage_path, checksum, uploaded_by) values ('${orgC}', '${srcC}', 1, '${orgC}/${srcC}/v1.pdf', 'h1', '${dan.id}') returning id;`).out;
  const v2 = as(dan, `insert into public.source_versions (org_id, source_id, version, storage_path, checksum, uploaded_by) values ('${orgC}', '${srcC}', 2, '${orgC}/${srcC}/v2.pdf', 'h2', '${dan.id}') returning id;`).out;
  check('Y1 un chemin de fichier autre que celui prévu pour la version est refusé', /path_exact|violates check/.test(as(dan, `insert into public.source_versions (org_id, source_id, version, storage_path, checksum, uploaded_by) values ('${orgC}', '${srcC}', 3, '${orgC}/autre/piege.pdf', 'h3', '${dan.id}');`).err));
  const kIns = (title, kind = 'regle') => as(dan, `insert into public.knowledge_nodes (org_id, source_version_id, kind, title, body, quote, page, created_by) values ('${orgC}', '${v1}', '${kind}', '${title}', '${title} : corps', '${title} extrait', 1, '${dan.id}') returning id;`).out;
  const k1 = kIns('Laver les mains'), k2 = kIns('Température frigo'), k3 = kIns('Allergènes', 'sensible');
  const kErr = kIns('Confondre DLC et DDM', 'erreur_frequente');
  check('Y2 une erreur fréquente est un type de connaissance', /^[0-9a-f-]{36}$/.test(kErr));
  [k1, k2, k3].forEach((k) => as(dan, `select public.set_knowledge_status('${k}', 'valide');`));
  // Preuves
  const ev = (u, k, outcome, extra = '') => asService(`insert into public.evidence_events (org_id, user_id, knowledge_id, activity, outcome, evaluator${extra ? ', level, reliability, context' : ''}) values ('${orgC}', '${u.id}', '${k}', 'simulation', '${outcome}', 'ia'${extra}) returning id;`);
  check('Y3 les cinq résultats sont distincts et acceptés, avec niveau, fiabilité et contexte', ['juste', 'partiel', 'faux', 'non_documente', 'insuffisant'].every((o) => ev(carla, k1, o, ", 4, 'moyenne', 'simulation:vente'").ok));
  check('Y4 un résultat inconnu ou un niveau hors échelle est refusé', !ev(carla, k1, 'bof').ok && !asService(`insert into public.evidence_events (org_id, user_id, knowledge_id, activity, outcome, evaluator, level) values ('${orgC}', '${carla.id}', '${k1}', 'simulation', 'juste', 'ia', 8);`).ok);
  check('Y5 une preuve reste immuable', !asService(`update public.evidence_events set outcome = 'juste' where org_id = '${orgC}';`).ok);
  // Graphe
  check('Y6 l’équipe de contenu relie deux connaissances (méthode humaine)', as(dan, `insert into public.knowledge_edges (org_id, from_id, to_id, relation, method, created_by) values ('${orgC}', '${k1}', '${k3}', 'prerequis', 'humain', '${dan.id}');`).ok);
  check('Y7 un client ne peut pas se faire passer pour l’IA, ni relier une connaissance à elle-même', !as(dan, `insert into public.knowledge_edges (org_id, from_id, to_id, relation, method, created_by) values ('${orgC}', '${k1}', '${k2}', 'precise', 'ia', '${dan.id}');`).ok && !as(dan, `insert into public.knowledge_edges (org_id, from_id, to_id, relation, method, created_by) values ('${orgC}', '${k1}', '${k1}', 'precise', 'humain', '${dan.id}');`).ok);
  const kA = as(alice, `select id from public.knowledge_nodes where org_id = '${orgA}' limit 1;`).out;
  check('Y8 impossible de relier une connaissance d’une autre organisation', !as(dan, `insert into public.knowledge_edges (org_id, from_id, to_id, relation, method, created_by) values ('${orgC}', '${k1}', '${kA}', 'prerequis', 'humain', '${dan.id}');`).ok);
  check('Y9 un collaborateur ne crée pas de relation et ne voit pas les relations non validées', !as(carla, `insert into public.knowledge_edges (org_id, from_id, to_id, relation, method, created_by) values ('${orgC}', '${k2}', '${k3}', 'precise', 'humain', '${carla.id}');`).ok && as(carla, 'select count(*) from public.knowledge_edges;').out === '0');
  const edge = as(dan, 'select id from public.knowledge_edges limit 1;').out;
  check('Y10 validée par l’équipe de contenu, la relation devient visible du collaborateur ; il ne peut pas la valider', /accès refusé/.test(as(carla, `select public.set_edge_status('${edge}', 'valide');`).err) && as(dan, `select public.set_edge_status('${edge}', 'valide');`).ok && as(carla, 'select count(*) from public.knowledge_edges;').out === '1');
  // Scénarios
  const sc = asService(`insert into public.scenarios (org_id, title, kind, created_by) values ('${orgC}', 'Client allergique', 'client', '${dan.id}') returning id;`).out;
  const sv1 = asService(`insert into public.scenario_versions (org_id, scenario_id, version, spec, knowledge_ids, created_by) values ('${orgC}', '${sc}', 1, '{"need":"secret","events":[]}', array['${k3}']::uuid[], '${dan.id}') returning id;`).out;
  check('Y11 un brouillon de scénario est invisible du collaborateur', as(carla, 'select count(*) from public.scenarios;').out === '0' && as(carla, 'select count(*) from public.scenario_versions;').out === '0');
  check('Y12 la fiche secrète n’est lisible que par un responsable, par la fonction dédiée', /secret/.test(as(dan, `select public.scenario_spec('${sv1}');`).out) && /accès refusé/.test(as(carla, `select public.scenario_spec('${sv1}');`).err));
  check('Y13 un collaborateur ne publie pas ; un responsable publie', /accès refusé/.test(as(carla, `select public.publish_scenario_version('${sv1}');`).err) && as(dan, `select public.publish_scenario_version('${sv1}');`).ok);
  check('Y14 publié : le collaborateur voit le scénario, jamais la colonne de la fiche', as(carla, 'select count(*) from public.scenario_versions;').out === '1' && !as(carla, 'select spec from public.scenario_versions;').ok);
  const sv2 = asService(`insert into public.scenario_versions (org_id, scenario_id, version, spec, knowledge_ids, created_by) values ('${orgC}', '${sc}', 2, '{"need":"v2"}', array['${k3}']::uuid[], '${dan.id}') returning id;`).out;
  as(dan, `select public.publish_scenario_version('${sv2}');`);
  check('Y15 nouvelle version publiée : l’ancienne devient obsolète, l’historique reste', as(dan, `select string_agg(version || ':' || status, ',' order by version) from public.scenario_versions where scenario_id = '${sc}';`).out === '1:obsolete,2:valide');
  check('Y16 une partie et une preuve référencent la version jouée', asService(`insert into public.scenario_sessions (org_id, user_id, kind, spec, state, scenario_version_id) values ('${orgC}', '${carla.id}', 'scenario', '{}', '{}', '${sv2}');`).ok && asService(`insert into public.evidence_events (org_id, user_id, knowledge_id, activity, outcome, evaluator, scenario_version_id, level, context) values ('${orgC}', '${carla.id}', '${k3}', 'simulation', 'juste', 'ia', '${sv2}', 4, 'scenario:client');`).ok);
  // Watchdog
  const skC = as(dan, `insert into public.skills (org_id, name, created_by) values ('${orgC}', 'Servir en sécurité', '${dan.id}') returning id;`).out;
  as(dan, `insert into public.skill_knowledge (org_id, skill_id, knowledge_id) values ('${orgC}', '${skC}', '${k3}');`);
  const ch = asService(`insert into public.policy_changes (org_id, source_id, from_version_id, to_version_id, created_by) values ('${orgC}', '${srcC}', '${v1}', '${v2}', '${dan.id}') returning id;`).out;
  const itMod = asService(`insert into public.policy_change_items (org_id, change_id, knowledge_id, change, sensitive, new_body, new_quote, new_page, explanation) values ('${orgC}', '${ch}', '${k3}', 'modifie', true, 'Allergènes : 14 désormais', '14 allergènes', 2, 'liste étendue') returning id;`).out;
  const itDel = asService(`insert into public.policy_change_items (org_id, change_id, knowledge_id, change) values ('${orgC}', '${ch}', '${k2}', 'supprime') returning id;`).out;
  const itSame = asService(`insert into public.policy_change_items (org_id, change_id, knowledge_id, change) values ('${orgC}', '${ch}', '${k1}', 'inchange') returning id;`).out;
  check('Y17 les changements ne sont pas lisibles par un collaborateur, ni par une autre organisation', as(carla, 'select count(*) from public.policy_changes;').out === '0' && as(alice, 'select count(*) from public.policy_change_items;').out === '0');
  const imp = as(dan, `select public.policy_change_impact('${ch}');`).out;
  check('Y18 l’impact liste compétences, scénarios publiés et personnes ayant des preuves sur l’ancienne version', /Servir en sécurité/.test(imp) && /Client allergique/.test(imp) && imp.includes(carla.id), imp.slice(0, 200));
  check('Y19 le collaborateur ne peut pas lire l’impact', /accès refusé/.test(as(carla, `select public.policy_change_impact('${ch}');`).err));
  const tExpert = as(dan, "select public.create_invitation((select id from public.organizations where name = 'Restaurant C'), 'expert@resto.fr', 'expert');").out;
  psql(`insert into auth.users values ('00000000-0000-0000-0000-000000000010', 'expert@resto.fr');`);
  const expert = U(10, 'expert@resto.fr').id ? { id: '00000000-0000-0000-0000-000000000010', email: 'expert@resto.fr' } : null;
  as(expert, `select public.accept_invitation('${tExpert}');`);
  check('Y20 un changement sensible ne peut pas être accepté par un expert (manager ou administrateur requis)', /accès refusé/.test(as(expert, `select public.decide_change_item('${itMod}', 'accepte');`).err));
  const newK = as(dan, `select public.decide_change_item('${itMod}', 'accepte');`).out;
  check('Y21 accepté : nouvelle connaissance validée sur la nouvelle version, l’ancienne « remplacée », la compétence suit',
    /^[0-9a-f-]{36}$/.test(newK) && as(dan, `select status || '|' || (source_version_id = '${v2}') || '|' || replaces from public.knowledge_nodes where id = '${newK}';`).out === `valide|true|${k3}` && as(dan, `select status from public.knowledge_nodes where id = '${k3}';`).out === 'remplace' && as(dan, `select count(*) from public.skill_knowledge where knowledge_id = '${newK}';`).out === '1');
  check('Y22 une décision ne se prend qu’une fois', /déjà décidé/.test(as(dan, `select public.decide_change_item('${itMod}', 'rejete');`).err));
  as(expert, `select public.decide_change_item('${itDel}', 'accepte');`); as(expert, `select public.decide_change_item('${itSame}', 'accepte');`);
  check('Y23 suppression acceptée : l’ancienne connaissance est « remplacée » sans successeur ; tout décidé : changement traité',
    as(dan, `select status from public.knowledge_nodes where id = '${k2}';`).out === 'remplace' && as(dan, `select status from public.policy_changes where id = '${ch}';`).out === 'traite');
  check('Y24 les preuves sur l’ancienne version restent intactes', as(dan, `select count(*) from public.evidence_events where knowledge_id = '${k3}';`).out === '1');
  check('Y25 chaque décision est journalisée', Number(as(dan, `select count(*) from public.audit_logs where org_id = '${orgC}' and action like 'changement.%';`).out) === 3);
  // Actions
  const n = as(dan, `select public.assign_learning_actions('${orgC}', array['${carla.id}', '${alice.id}']::uuid[], 'revalidation', 'La procédure allergènes a changé', array['${newK}']::uuid[], null, '${ch}');`).out;
  check('Y26 un responsable assigne une revalidation ; une personne extérieure à l’organisation est ignorée', n === '1');
  check('Y27 le collaborateur voit ses actions, pas celles des autres ; une autre organisation ne voit rien', as(carla, 'select count(*) from public.learning_actions;').out === '1' && as(alice, 'select count(*) from public.learning_actions;').out === '0');
  const act = as(carla, 'select id from public.learning_actions limit 1;').out;
  check('Y28 il marque son action faite, mais ne peut pas l’annuler', as(carla, `select public.set_action_status('${act}', 'fait');`).ok && /accès refusé/.test(as(carla, `select public.set_action_status('${act}', 'annule');`).err));
  check('Y29 un collaborateur ne peut pas assigner d’actions', /accès refusé/.test(as(carla, `select public.assign_learning_actions('${orgC}', array['${carla.id}']::uuid[], 'revoir', 'xxx');`).err));
  // Validation humaine
  check('Y30 un manager valide une compétence au poste : preuve humaine, fiabilité forte, niveau 5', as(dan, `select public.record_human_validation('${orgC}', '${carla.id}', 'juste', 'Observée au service du midi', '${skC}');`).ok
    && as(carla, "select evaluator || '|' || reliability || '|' || level from public.evidence_events where activity = 'validation_humaine';").out === 'humain|forte|5');
  check('Y31 on ne valide pas ses propres compétences ; un collaborateur ne valide personne', /propres/.test(as(dan, `select public.record_human_validation('${orgC}', '${dan.id}', 'juste', 'x', '${skC}');`).err) && /accès refusé/.test(as(carla, `select public.record_human_validation('${orgC}', '${dan.id}', 'juste', 'x', '${skC}');`).err));
  // Données personnelles
  const exp = as(carla, `select public.export_my_org_data('${orgC}');`).out;
  check('Y32 export : mes preuves, mes simulations, mes actions, et rien des autres', /Restaurant C/.test(exp) && /validation_humaine/.test(exp) && !exp.includes(dan.id.slice(-6) + '","user') && JSON.parse(exp).evidence.length >= 6);
  check('Y33 export refusé hors de l’organisation', /accès refusé/.test(as(alice, `select public.export_my_org_data('${orgC}');`).err));
  asService(`insert into public.evidence_events (org_id, user_id, knowledge_id, activity, outcome, evaluator) values ('${orgC}', '${eve.id}', '${k1}', 'diagnostic', 'juste', 'regle');`);
  const er = as(carla, `select public.erase_my_org_data('${orgC}');`);
  check('Y34 effacement : mes preuves et simulations disparaissent, celles des autres restent, c’est journalisé sans contenu',
    er.ok && as(dan, `select count(*) from public.evidence_events where org_id = '${orgC}' and user_id = '${carla.id}';`).out === '0' && as(dan, `select count(*) from public.evidence_events where org_id = '${orgC}' and user_id = '${eve.id}';`).out === '1' && as(dan, "select count(*) from public.audit_logs where action = 'donnees.effacees';").out === '1', er.err);
  check('Y35 hors de cette fonction, une preuve ne se supprime toujours pas', !as(dan, `delete from public.evidence_events where org_id = '${orgC}';`).ok || as(dan, `select count(*) from public.evidence_events where org_id = '${orgC}';`).out === '1');
  check('Y36 la durée de conservation se règle par un administrateur seulement', as(dan, `select public.set_retention('${orgC}', 90);`).ok && /accès refusé/.test(as(carla, `select public.set_retention('${orgC}', 30);`).err) && !as(dan, `select public.set_retention('${orgC}', 5);`).ok);
  asService(`insert into public.scenario_sessions (org_id, user_id, spec, state, transcript, created_at) values ('${orgC}', '${eve.id}', '{}', '{}', '[{"role":"client","text":"vieux"}]', now() - interval '200 days'), ('${orgC}', '${eve.id}', '{}', '{}', '[{"role":"client","text":"récent"}]', now());`);
  check('Y37 la purge vide les transcriptions trop anciennes seulement (débrief et preuves restent) ; réservée au serveur',
    asService('select public.purge_expired_transcripts();').out === '1' && asService(`select count(*) from public.scenario_sessions where org_id = '${orgC}' and transcript::text like '%récent%';`).out === '1' && !as(dan, 'select public.purge_expired_transcripts();').ok);
  check('Y38 le journal des appels accepte les nouvelles tâches', psql(`insert into public.ai_calls (user_id, mode, model) values ('${dan.id}', 'relations', 'm'), ('${dan.id}', 'scenario', 'm'), ('${dan.id}', 'comparer', 'm'), ('${dan.id}', 'situation', 'm'), ('${dan.id}', 'invitation', 'm'), ('${dan.id}', 'structurer', 'm');`).ok);
  check('Y39 le suivi des envois d’invitation est lisible par un responsable', as(dan, 'select count(sent_at) + sum(send_count) from public.invitations;').ok);
}

// ---------- Experience Architecture (009) : provenance, revalidation ciblée, hors référentiel ----------
{
  const m9 = psql(file('supabase/migrations/009_experience.sql'));
  check('Z0 la migration 009 s’applique sur la base existante (données conservées)', m9.ok && as(dan, "select count(*) from public.knowledge_nodes where status = 'valide';").out !== '0', m9.err.slice(0, 300));
  check('Z0b la migration 009 peut être rejouée sans erreur', psql(file('supabase/migrations/009_experience.sql')).ok);
  check('Z0c les connaissances validées avant 009 restent validées, signalées « provenance non vérifiée »', as(dan, "select count(*) from public.knowledge_nodes where status = 'valide' and provenance = 'non_verifiee';").out !== '0');
  const orgC = as(dan, "select id from public.organizations where name = 'Restaurant C';").out;
  const srcC = as(dan, "select id from public.sources where title = 'Procédure hygiène';").out;
  const expert = { id: '00000000-0000-0000-0000-000000000010', email: 'expert@resto.fr' };
  const ver = (n, sum) => as(dan, `insert into public.source_versions (org_id, source_id, version, storage_path, checksum, uploaded_by) values ('${orgC}', '${srcC}', ${n}, '${orgC}/${srcC}/v${n}.pdf', '${sum}', '${dan.id}') returning id;`).out;
  const v3 = ver(3, 'abc123'), v4 = ver(4, 'def456');
  const kNew = (v, title, quote) => as(dan, `insert into public.knowledge_nodes (org_id, source_version_id, kind, title, body, quote, page, created_by) values ('${orgC}', '${v}', 'regle', '${title}', '${title} : corps', '${quote}', 1, '${dan.id}') returning id;`).out;
  const serverOk = (v, sha) => asService(`update public.source_versions set server_sha256 = '${sha}', integrity = 'conforme', verified_at = now() where id = '${v}';`);
  const verify = (k, sha) => asService(`update public.knowledge_nodes set provenance = 'verifiee', provenance_sha256 = '${sha}', provenance_at = now() where id = '${k}';`);
  // 1. Provenance
  check('Z1 le navigateur ne peut pas déclarer une provenance vérifiée, ni à la création ni après', !as(dan, `insert into public.knowledge_nodes (org_id, source_version_id, kind, title, body, quote, page, created_by, provenance) values ('${orgC}', '${v3}', 'regle', 'Pirate', 'x', 'x', 1, '${dan.id}', 'verifiee');`).ok
    && !as(dan, `update public.knowledge_nodes set provenance = 'verifiee' where source_version_id = '${v3}';`).ok && !as(dan, `update public.source_versions set integrity = 'conforme', server_sha256 = 'abc123' where id = '${v3}';`).ok);
  const kP = kNew(v3, 'Lavage des mains', 'Se laver les mains 30 secondes');
  const blocked = as(dan, `select public.set_knowledge_status('${kP}', 'valide');`);
  check('Z2 validation refusée tant que le serveur n’a pas retrouvé l’extrait dans le fichier stocké (erreur explicite, statut inchangé)', /provenance non vérifiée/.test(blocked.err) && as(dan, `select status from public.knowledge_nodes where id = '${kP}';`).out === 'propose');
  serverOk(v3, 'abc123'); verify(kP, 'abc123');
  check('Z3 extrait vérifié sur le fichier actuel : la validation passe', as(dan, `select public.set_knowledge_status('${kP}', 'valide');`).ok && as(dan, `select status from public.knowledge_nodes where id = '${kP}';`).out === 'valide');
  const kQ = kNew(v3, 'Gants', 'Porter des gants'); verify(kQ, 'ancienne-empreinte');
  check('Z4 un extrait vérifié sur un autre fichier (empreinte différente) ne permet pas de valider', /provenance non vérifiée/.test(as(dan, `select public.set_knowledge_status('${kQ}', 'valide');`).err));
  verify(kQ, 'abc123'); asService(`update public.source_versions set integrity = 'divergent' where id = '${v3}';`);
  check('Z5 version divergente (le fichier stocké ne correspond pas à l’empreinte déclarée) : toute validation est bloquée', /empreinte déclarée/.test(as(dan, `select public.set_knowledge_status('${kQ}', 'valide');`).err));
  serverOk(v3, 'abc123');
  as(dan, `update public.knowledge_nodes set page = 2 where id = '${kP}';`);
  check('Z6 changer la page d’une connaissance validée la remet à revalider, provenance à vérifier', as(dan, `select status || '|' || provenance from public.knowledge_nodes where id = '${kP}';`).out === 'a_revalider|non_verifiee');
  verify(kP, 'abc123'); as(dan, `select public.set_knowledge_status('${kP}', 'valide');`);
  asService(`insert into public.evidence_events (org_id, user_id, knowledge_id, activity, outcome, evaluator, source_version_id) values ('${orgC}', '${eve.id}', '${kP}', 'simulation', 'juste', 'ia', '${v4}');`);
  check('Z7 chaque preuve porte la version et l’empreinte du document de sa connaissance (pas celles fournies à l’écriture)', as(dan, `select (source_version_id = '${v3}') || '|' || source_sha256 from public.evidence_events where knowledge_id = '${kP}';`).out === 'true|abc123');
  // 2. Invalidation ciblée
  const skH = as(dan, `insert into public.skills (org_id, name, created_by) values ('${orgC}', 'Hygiène des mains', '${dan.id}') returning id;`).out;
  as(dan, `insert into public.skill_knowledge (org_id, skill_id, knowledge_id) values ('${orgC}', '${skH}', '${kP}');`);
  const kG = kQ; as(dan, `select public.set_knowledge_status('${kG}', 'valide');`);
  const kT = kNew(v3, 'Tablier', 'Mettre un tablier propre'); verify(kT, 'abc123'); as(dan, `select public.set_knowledge_status('${kT}', 'valide');`);
  asService(`insert into public.evidence_events (org_id, user_id, knowledge_id, activity, outcome, evaluator) values ('${orgC}', '${carla.id}', '${kP}', 'diagnostic', 'faux', 'regle'), ('${orgC}', '${eve.id}', '${kG}', 'diagnostic', 'juste', 'regle'), ('${orgC}', '${eve.id}', '${kT}', 'diagnostic', 'juste', 'regle');`);
  const evBefore = as(dan, `select count(*) || '|' || string_agg(outcome, ',' order by id) from public.evidence_events where org_id = '${orgC}';`).out;
  serverOk(v4, 'def456');
  const ch2 = asService(`insert into public.policy_changes (org_id, source_id, from_version_id, to_version_id, created_by) values ('${orgC}', '${srcC}', '${v3}', '${v4}', '${dan.id}') returning id;`).out;
  const item = (k, change, quote) => asService(`insert into public.policy_change_items (org_id, change_id, knowledge_id, change, new_body, new_quote, new_page, explanation) values ('${orgC}', '${ch2}', '${k}', '${change}', 'nouveau corps', ${quote ? `'${quote}'` : 'null'}, ${quote ? 1 : 'null'}, 'x') returning id;`).out;
  const iMod = item(kP, 'modifie', 'Se laver les mains 40 secondes'), iNoQuote = item(kG, 'modifie', null), iRef = item(kT, 'reformule', 'Porter un tablier propre');
  const kP2 = as(dan, `select public.decide_change_item('${iMod}', 'accepte');`).out;
  check('Z8 changement accepté avec un extrait retrouvé par le serveur : nouvelle connaissance validée, provenance vérifiée sur la nouvelle empreinte',
    as(dan, `select status || '|' || provenance || '|' || provenance_sha256 from public.knowledge_nodes where id = '${kP2}';`).out === 'valide|verifiee|def456');
  const rv = as(dan, `select user_id || '|' || coalesce(skill_id::text, '-') || '|' || status from public.skill_revalidations where change_item_id = '${iMod}';`).out;
  check('Z9 seule la personne dont une preuve juste reposait sur l’ancienne règle doit revalider la compétence (pas celle qui s’était trompée)', rv === `${eve.id}|${skH}|requires_revalidation`, rv);
  check('Z10 les preuves historiques sont intactes (aucune modification, aucune suppression)', as(dan, `select count(*) || '|' || string_agg(outcome, ',' order by id) from public.evidence_events where org_id = '${orgC}';`).out === evBefore);
  check('Z11 une micro-mission de revalidation est créée, avec la nouvelle règle', /40 secondes/.test(as(eve, `select reason from public.learning_actions where change_id = '${ch2}' and origin = 'watchdog';`).out));
  check('Z12 revalidations : la personne voit les siennes, un manager celles de l’équipe, un collègue et une autre organisation rien',
    as(eve, 'select count(*) from public.skill_revalidations;').out === '1' && as(carla, 'select count(*) from public.skill_revalidations;').out === '0' && as(alice, 'select count(*) from public.skill_revalidations;').out === '0' && as(dan, 'select count(*) from public.skill_revalidations;').out === '1');
  check('Z13 personne ne crée ni ne modifie une revalidation depuis le navigateur', !as(dan, `insert into public.skill_revalidations (org_id, user_id, knowledge_id, change_id, change_item_id, reason) values ('${orgC}', '${carla.id}', '${kP}', '${ch2}', '${iMod}', 'xxx');`).ok && !as(eve, "update public.skill_revalidations set status = 'revalidee';").ok);
  const kG2 = as(dan, `select public.decide_change_item('${iNoQuote}', 'accepte');`).out;
  check('Z14 changement accepté sans extrait retrouvé : la connaissance n’est pas validée (à revalider, provenance introuvable)', as(dan, `select status || '|' || provenance from public.knowledge_nodes where id = '${kG2}';`).out === 'a_revalider|introuvable');
  as(dan, `select public.decide_change_item('${iRef}', 'accepte');`);
  check('Z15 une reformulation (même sens) n’invalide aucune compétence', as(dan, `select count(*) from public.skill_revalidations where change_item_id = '${iRef}';`).out === '0');
  asService(`insert into public.evidence_events (org_id, user_id, knowledge_id, activity, outcome, evaluator) values ('${orgC}', '${eve.id}', '${kP2}', 'simulation', 'juste', 'ia');`);
  check('Z16 une preuve juste sur la nouvelle règle clôt la revalidation (l’ancienne preuve reste)', as(dan, `select status || '|' || (resolved_evidence is not null) from public.skill_revalidations where change_item_id = '${iMod}';`).out === 'revalidee|true');
  const rvG = as(dan, `select id from public.skill_revalidations where change_item_id = '${iNoQuote}';`).out;
  check('Z17 un manager peut annuler une revalidation, pas un collaborateur', /accès refusé/.test(as(carla, `select public.cancel_revalidation('${rvG}');`).err) && as(dan, `select public.cancel_revalidation('${rvG}');`).ok && as(dan, `select status from public.skill_revalidations where id = '${rvG}';`).out === 'annulee');
  // 3. Hors référentiel
  check('Z18 le navigateur ne peut pas écrire de signalement hors référentiel', !as(eve, `insert into public.out_of_scope_knowledge (org_id, user_id, claim) values ('${orgC}', '${eve.id}', 'astuce');`).ok);
  const oos = asService(`insert into public.out_of_scope_knowledge (org_id, user_id, claim, context, rationale) values ('${orgC}', '${eve.id}', 'Le lave-mains du fond est plus rapide', 'simulation:client', 'pratique de terrain plausible') returning id;`).out;
  check('Z19 signalement lisible par l’équipe de contenu et par son auteur ; pas par un collègue ni une autre organisation',
    as(expert, 'select count(*) from public.out_of_scope_knowledge;').out === '1' && as(eve, 'select count(*) from public.out_of_scope_knowledge;').out === '1' && as(carla, 'select count(*) from public.out_of_scope_knowledge;').out === '0' && as(alice, 'select count(*) from public.out_of_scope_knowledge;').out === '0');
  check('Z20 l’équipe de contenu décide (à documenter), un collaborateur non', /accès refusé/.test(as(carla, `select public.review_out_of_scope('${oos}', 'ecartee');`).err) && as(expert, `select public.review_out_of_scope('${oos}', 'a_documenter');`).ok);
  check('Z21 un signalement hors référentiel n’est ni une preuve juste ni une erreur', as(dan, `select count(*) from public.evidence_events where org_id = '${orgC}' and detail::text like '%lave-mains%';`).out === '0');
  const ex9 = JSON.parse(as(eve, `select public.export_my_org_data('${orgC}');`).out || '{}');
  check('Z22 l’export contient mes revalidations et mes signalements', (ex9.revalidations || []).length === 2 && (ex9.out_of_scope || []).length === 1);
  as(eve, `select public.erase_my_org_data('${orgC}');`);
  check('Z23 l’effacement les supprime aussi', as(dan, `select count(*) from public.skill_revalidations where user_id = '${eve.id}';`).out === '0' && as(dan, `select count(*) from public.out_of_scope_knowledge where user_id = '${eve.id}';`).out === '0');
}

// ---------- Retours des participants (010) ----------
{
  const m10 = psql(file('supabase/migrations/010_feedback.sql'));
  check('F0 la migration 010 s’applique et peut être rejouée', m10.ok && psql(file('supabase/migrations/010_feedback.sql')).ok, m10.err.slice(0, 300));
  const orgC = as(dan, "select id from public.organizations where name = 'Restaurant C';").out;
  const orgA = as(alice, "select id from public.organizations limit 1;").out;
  const fb = (u, cols, vals) => as(u, `insert into public.feedback (${cols}) values (${vals});`);
  check('F1 un membre envoie un retour rattaché à son organisation ; l’auteur est imposé (pas d’usurpation)',
    fb(carla, 'org_id, space, blocked, learned_score', `'${orgC}', 'business', 'Bouton introuvable', 4`).ok && as(dan, `select user_id from public.feedback where org_id = '${orgC}';`).out === carla.id
    && !fb(carla, 'org_id, space, blocked, user_id', `'${orgC}', 'business', 'x', '${dan.id}'`).ok);
  check('F2 impossible d’écrire un retour dans une organisation dont on n’est pas membre', !fb(carla, 'org_id, space, blocked', `'${orgA}', 'business', 'intrusion'`).ok);
  check('F3 un retour Student n’a pas d’organisation ; un retour vide est refusé', fb(carla, 'space, would_use', `'student', 'oui'`).ok && !fb(carla, 'space', `'student'`).ok && !fb(carla, 'space, blocked', `'student' , ''`).ok && !fb(carla, 'org_id, space, blocked', `null, 'business', 'x'`).ok);
  check('F4 les responsables lisent les retours de leur organisation, jamais les retours Student', as(dan, 'select count(*) from public.feedback;').out === '1');
  check('F5 un collègue (expert) ne lit pas le retour d’un autre ; une autre organisation ne voit rien', as({ id: '00000000-0000-0000-0000-000000000010', email: 'expert@resto.fr' }, 'select count(*) from public.feedback;').out === '0' && as(alice, 'select count(*) from public.feedback;').out === '0');
  check('F6 l’auteur voit ses deux retours, ne peut pas les modifier, peut les effacer', as(carla, 'select count(*) from public.feedback;').out === '2' && !as(carla, "update public.feedback set blocked = 'autre';").ok
    && as(carla, "delete from public.feedback where space = 'student';").ok && as(carla, 'select count(*) from public.feedback;').out === '1');
  check('F7 un responsable ne peut pas effacer le retour d’un autre', as(dan, 'delete from public.feedback;').ok && as(carla, 'select count(*) from public.feedback;').out === '1');
  as(carla, `select public.erase_my_org_data('${orgC}');`);
  check('F8 l’effacement de mes données d’organisation efface aussi mes retours de cette organisation', as(carla, 'select count(*) from public.feedback;').out === '0');
}

// ---------- Arbor League (011) : trophées et rangs fondés sur les preuves, double voile, cordées, mentorat, saisons ----------
{
  const m11 = psql(file('supabase/migrations/011_league.sql'));
  check('L0 la migration 011 s’applique sur la base existante (historique recalculé) et peut être rejouée', m11.ok && psql(file('supabase/migrations/011_league.sql')).ok, m11.err.slice(0, 400));
  const P = (n, email) => ({ id: `00000000-0000-0000-0000-0000000000${n}`, email });
  const leo = P(20, 'leo@verger.fr'), mia = P(21, 'mia@verger.fr'), noe = P(22, 'noe@verger.fr'), zoe = P(23, 'zoe@verger.fr');
  psql(`insert into auth.users values ${[leo, mia, noe, zoe].map((u) => `('${u.id}', '${u.email}')`).join(',')};`);
  const orgV = as(leo, `select public.create_organization('Le Verger', 'retail');`).out;
  [mia, noe, zoe].forEach((u) => { const t = as(leo, `select public.create_invitation('${orgV}', '${u.email}', 'member');`).out; as(u, `select public.accept_invitation('${t}');`); });
  const src = asService(`insert into public.sources (org_id, title, created_by) values ('${orgV}', 'Guide', '${leo.id}') returning id;`).out;
  const ver = asService(`insert into public.source_versions (org_id, source_id, version, storage_path, uploaded_by) values ('${orgV}', '${src}', 1, '${orgV}/${src}/v1.pdf', '${leo.id}') returning id;`).out;
  const K = (t) => asService(`insert into public.knowledge_nodes (org_id, source_version_id, kind, title, body, quote, page, status, created_by) values ('${orgV}', '${ver}', 'regle', '${t}', '${t}', '${t} extrait', 1, 'valide', '${leo.id}') returning id;`).out;
  const k1 = K('Accueil client'), k2 = K('Retour produit'), k3 = K('Garantie'), k4 = K('Sécurité'), k5 = K('Caisse');
  const ev = (u, k, outcome, level, ctx, daysAgo, session = null, extra = '') => asService(`insert into public.evidence_events (org_id, user_id, knowledge_id, activity, outcome, evaluator, level, context, session_id, at${extra ? ', detail' : ''})
    values ('${orgV}', '${u.id}', '${k}', 'simulation', '${outcome}', 'ia', ${level === null ? 'null' : level}, '${ctx}', ${session ? `md5('${session}')::uuid` : 'null'}, now() - interval '${daysAgo} days'${extra ? `, '${extra}'` : ''}) returning id;`).out;
  const awards = (u, key) => asService(`select count(*) from public.league_awards where org_id = '${orgV}' and user_id = '${u.id}'${key ? ` and trophy_key = '${key}'` : ''};`).out;
  const rank = (u) => asService(`select coalesce(max(rank), 1) from public.league_rank_history where org_id = '${orgV}' and user_id = '${u.id}';`).out;
  // Première pousse : seulement une application (niveau >= 4), pas un QCM
  asService(`insert into public.evidence_events (org_id, user_id, knowledge_id, activity, outcome, evaluator, level, context)  values ('${orgV}', '${mia.id}', '${k1}', 'diagnostic', 'juste', 'regle', 2, 'diagnostic', now() - interval '21 days');`);
  check('L1 une réponse juste de diagnostic (reconnue) ne donne pas « Première pousse »', awards(mia, 'premiere_pousse') === '0' && rank(mia) === '1');
  const e1 = ev(mia, k1, 'juste', 4, 'simulation:client', 20, 's1');
  check('L2 première application : « Première pousse », datée et rattachée à sa preuve ; rang Pousse',
    asService(`select evidence_id || '|' || (awarded_at = (select at from public.evidence_events where id = ${e1})) from public.league_awards where user_id = '${mia.id}' and trophy_key = 'premiere_pousse';`).out === `${e1}|true` && rank(mia) === '2');
  ev(mia, k2, 'juste', 4, 'simulation:client', 19, 's2');
  check('L3 pas de double récompense (une seule « Première pousse »)', awards(mia, 'premiere_pousse') === '1');
  ev(mia, k1, 'juste', 4, 'simulation:procedure', 18, 's3');
  check('L4 une connaissance appliquée dans deux contextes : « Maître du terrain », une fois par connaissance', awards(mia, 'maitre_terrain') === '1');
  ev(mia, k1, 'juste', 4, 'simulation:technique', 17, 's4');
  check('L4b un troisième contexte ne la redonne pas', awards(mia, 'maitre_terrain') === '1');
  // Résilience : erreur puis application dans une autre partie ; pas dans la même partie
  ev(noe, k3, 'faux', null, 'simulation:client', 15, 'n1'); ev(noe, k3, 'juste', 4, 'simulation:client', 15, 'n1');
  check('L5 erreur puis réussite dans la même partie : pas encore de résilience', awards(noe, 'resilience') === '0');
  ev(noe, k3, 'juste', 4, 'simulation:client', 10, 'n2');
  check('L5b erreur puis application juste dans une autre partie : « Feuille de résilience » (l’échec initial n’est pas pénalisé)', awards(noe, 'resilience') === '1' && rank(noe) === '2');
  // Feuille d'or : 7 jours d'écart, dernière juste
  ev(mia, k2, 'juste', 4, 'simulation:client', 5, 's5');
  check('L6 réussites à au moins 7 jours d’écart : « Feuille d’or »', awards(mia, 'feuille_or') === '1');
  ev(mia, k3, 'juste', 4, 'simulation:client', 30, 's6'); ev(mia, k3, 'juste', 4, 'simulation:client', 2, 's7');
  ev(mia, k4, 'juste', 4, 'simulation:client', 30, 's8'); ev(mia, k4, 'juste', 4, 'simulation:client', 1, 's9');
  check('L7 trois feuilles d’or : « Arbre de savoir » ; rang Arbuste (3 appliquées, 1 durable)', awards(mia, 'feuille_or') === '3' && awards(mia, 'arbre_savoir') === '1' && Number(rank(mia)) >= 3, rank(mia));
  ev(mia, k1, 'faux', null, 'simulation:client', 0, 's10');
  check('L8 une erreur ultérieure ne retire ni trophée ni rang', awards(mia, 'feuille_or') === '3' && Number(rank(mia)) >= 3);
  // Double voile
  check('L9 chacun lit ses trophées avec leur preuve source ; pas ceux des autres', as(mia, 'select count(*) from public.league_awards where evidence_id is not null;').out === awards(mia) && as(mia, `select count(*) from public.league_awards where user_id = '${noe.id}';`).out === '0');
  check('L10 personne n’écrit un trophée, un rang ou un mentorat depuis le navigateur', !as(mia, `insert into public.league_awards (org_id, user_id, trophy_key, scope_key) values ('${orgV}', '${mia.id}', 'mentor', 'x');`).ok
    && !as(mia, `insert into public.league_rank_history (org_id, user_id, rank) values ('${orgV}', '${mia.id}', 5);`).ok && !as(leo, `update public.league_awards set trophy_key = 'mentor';`).ok);
  const board = as(noe, `select public.league_board('${orgV}');`);
  check('L11 tableau public : rangs et trophées de chacun, sans preuve, sans erreur, sans confiance', board.ok && /arbre_savoir/.test(board.out) && /"rank": 3|"rank":3/.test(board.out) && !/evidence|faux|confidence|resilience_detail/.test(board.out.replace(/resilience/g, 'r')), board.out.slice(0, 160));
  check('L12 une autre organisation n’a pas accès au tableau', /accès refusé/.test(as(alice, `select public.league_board('${orgV}');`).err) && as(alice, 'select count(*) from public.league_awards;').out === '0');
  const mine = JSON.parse(as(mia, `select public.my_league('${orgV}');`).out || '{}');
  check('L13 ma League : rang, compteurs, prochain rang, trophées avec la preuve et la connaissance', mine.rank >= 3 && mine.applied === 4 && mine.durable === 3 && mine.awards.some((a) => a.trophy === 'feuille_or' && a.evidence && a.knowledge));
  // Mentorat (greffon)
  check('L14 mentorat : réservé aux responsables, le mentor doit avoir appliqué la connaissance, pas d’auto-désignation',
    /accès refusé/.test(as(mia, `select public.league_start_mentorship('${orgV}', '${mia.id}', '${noe.id}', '${k1}');`).err)
    && /appliqué/.test(as(leo, `select public.league_start_mentorship('${orgV}', '${zoe.id}', '${noe.id}', '${k1}');`).err)
    && !as(leo, `select public.league_start_mentorship('${orgV}', '${mia.id}', '${mia.id}', '${k1}');`).ok);
  const ment = as(leo, `select public.league_start_mentorship('${orgV}', '${mia.id}', '${noe.id}', '${k1}');`).out;
  check('L15 être désignée mentor ne rapporte rien', /^[0-9a-f-]{36}$/.test(ment) && awards(mia, 'mentor') === '0');
  ev(noe, k1, 'juste', 4, 'simulation:client', 0, 'n3');
  check('L16 la personne accompagnée applique la connaissance : « Mentor » pour le mentor, une seule fois, mentorat réussi',
    awards(mia, 'mentor') === '1' && asService(`select status from public.league_mentorships where id = '${ment}';`).out === 'reussi');
  ev(noe, k1, 'juste', 4, 'simulation:procedure', 0, 'n4');
  check('L16b une nouvelle application ne redonne pas « Mentor »', awards(mia, 'mentor') === '1');
  // anti-collusion : validation humaine par le mentor lui-même
  as(leo, `select public.set_member('${orgV}', '${zoe.id}', 'manager');`);
  ev(zoe, k5, 'juste', 4, 'simulation:client', 3, 'z1');
  const m2 = as(leo, `select public.league_start_mentorship('${orgV}', '${zoe.id}', '${mia.id}', '${k5}');`).out;
  as(zoe, `select public.record_human_validation('${orgV}', '${mia.id}', 'juste', 'vu en caisse', null, '${k5}');`);
  check('L17 une validation au poste faite par le mentor ne lui rapporte pas « Mentor »', awards(zoe, 'mentor') === '0' && asService(`select status from public.league_mentorships where id = '${m2}';`).out === 'actif');
  ev(mia, k5, 'juste', 4, 'simulation:client', 0, 's11');
  check('L17b une application observée par ailleurs, oui', awards(zoe, 'mentor') === '1');
  // Cordées
  check('L18 cordée : créée par un responsable seulement', !as(mia, `select public.league_save_cordee('${orgV}', 'Caisse', 'equipe', array['${mia.id}']::uuid[]);`).ok);
  const cord = as(leo, `select public.league_save_cordee('${orgV}', 'Équipe caisse', 'equipe', array['${mia.id}', '${noe.id}', '${alice.id}']::uuid[]);`).out;
  const b2 = JSON.parse(as(noe, `select public.league_board('${orgV}');`).out);
  const c = (b2.cordees || []).find((x) => x.id === cord) || {};
  check('L19 une personne extérieure n’est pas ajoutée ; la cordée montre un progrès collectif, sans détail individuel', c.members === 2 && c.applied > 0 && !/faux/.test(JSON.stringify(c)), JSON.stringify(c));
  // Saisons et défis
  const season = as(leo, `select public.league_create_season('${orgV}', 'Printemps', now() - interval '1 day', now() + interval '30 days');`).out;
  check('L20 deux saisons ne se chevauchent pas', /chevauch|couvre/.test(as(leo, `select public.league_create_season('${orgV}', 'Doublon', now(), now() + interval '5 days');`).err));
  check('L21 un défi porte sur des connaissances validées de l’organisation', !as(leo, `select public.league_create_challenge('${orgV}', '${season}', 'Défi', array['00000000-0000-0000-0000-000000000099']::uuid[], 1, '${cord}');`).ok);
  const ch = as(leo, `select public.league_create_challenge('${orgV}', '${season}', 'Garantie maîtrisée', array['${k3}']::uuid[], 1, '${cord}');`).out;
  ev(mia, k3, 'juste', 4, 'simulation:client', 0, 's12');
  check('L22 défi pas encore atteint tant que tout le groupe n’y est pas (personne n’est pénalisé pour autant)', asService(`select achieved_at is null from public.league_challenges where id = '${ch}';`).out === 't' && awards(mia, 'defi_releve') === '0');
  ev(noe, k3, 'juste', 4, 'simulation:procedure', 0, 'n5');
  check('L23 défi atteint : « Défi relevé » de saison pour chaque membre de la cordée', awards(mia, 'defi_releve') === '1' && awards(noe, 'defi_releve') === '1' && asService(`select count(*) from public.league_awards where trophy_key = 'defi_releve' and season_id = '${season}';`).out === '2');
  const b3 = JSON.parse(as(mia, `select public.league_board('${orgV}');`).out);
  const me3 = b3.members.find((x) => x.user_id === mia.id);
  check('L24 le score de saison ne compte que la saison (un nouveau venu n’est pas désavantagé)', me3.season_awards < Number(awards(mia)) && me3.season_awards >= 1 && b3.season && b3.season.name === 'Printemps', JSON.stringify(me3));
  // Recalcul idempotent, effacement
  const before = asService(`select count(*) from public.league_awards where org_id = '${orgV}';`).out;
  check('L25 recalcul de l’historique : idempotent (aucun trophée en double)', as(leo, `select public.league_backfill('${orgV}');`).ok && asService(`select count(*) from public.league_awards where org_id = '${orgV}';`).out === before && /accès refusé/.test(as(mia, `select public.league_backfill('${orgV}');`).err));
  as(noe, `select public.erase_my_org_data('${orgV}');`);
  check('L26 effacement de mes données : mes trophées et mon rang disparaissent, pas ceux des autres', awards(noe) === '0' && rank(noe) === '1' && Number(awards(mia)) > 0);
}

// ---------- Transmission & Knowledge Sharing (012) : soumise, relue par un responsable, jamais publiée seule ----------
{
  const m12 = psql(file('supabase/migrations/012_transmission.sql'));
  check('TR0 la migration 012 s’applique et peut être rejouée', m12.ok && psql(file('supabase/migrations/012_transmission.sql')).ok, m12.err.slice(0, 300));
  const P = (n, email) => ({ id: `00000000-0000-0000-0000-0000000000${n}`, email });
  const ana = P(30, 'ana@atelier.fr'), tom = P(31, 'tom@atelier.fr'), eva = P(32, 'eva@atelier.fr'), out = P(33, 'out@ailleurs.fr');
  psql(`insert into auth.users values ${[ana, tom, eva, out].map((u) => `('${u.id}', '${u.email}')`).join(',')};`);
  const orgT = as(ana, `select public.create_organization('Atelier', 'retail');`).out;
  [[tom, 'member'], [eva, 'expert']].forEach(([u, r]) => { const t = as(ana, `select public.create_invitation('${orgT}', '${u.email}', '${r}');`).out; as(u, `select public.accept_invitation('${t}');`); });
  as(out, `select public.create_organization('Ailleurs', 'retail');`);
  const sub = (u, title) => as(u, `select public.submit_transmission('${orgT}', '${title}', 'Un client hésite entre deux tailles de vélo.', '["Mesurer l’entrejambe", "Lire le tableau du fabricant", "Faire essayer"]'::jsonb, '["Se fier à la taille seule"]'::jsonb, '[]'::jsonb);`);
  const t1 = sub(tom, 'Choisir la taille d’un vélo');
  check('TR1 un membre soumet une transmission : elle est « soumise », à son nom', t1.ok && asService(`select status || '|' || author from public.transmissions where id = '${t1.out}';`).out === `soumise|${tom.id}`, t1.err);
  check('TR2 écrire directement dans la table est impossible (statut et auteur imposés par la fonction)', !as(tom, `insert into public.transmissions (org_id, author, title, situation, steps, status) values ('${orgT}', '${tom.id}', 'Pirate', 'Une situation inventée', '["a","b"]', 'validee');`).ok);
  check('TR3 moins de deux étapes : refusé', !sub(tom, 'X').ok || !as(tom, `select public.submit_transmission('${orgT}', 'Une étape', 'Une situation de test', '["une seule"]'::jsonb);`).ok);
  check('TR4 un autre membre ne voit pas une transmission non validée ; l’autre organisation ne voit rien', as(out, 'select count(*) from public.transmissions;').out === '0');
  check('TR5 l’auteur ne valide pas sa propre transmission ; un membre non responsable non plus', !as(tom, `select public.review_transmission('${t1.out}', 'validee');`).ok);
  check('TR6 un rejet doit être motivé', /explique/.test(as(eva, `select public.review_transmission('${t1.out}', 'rejetee', '');`).err));
  check('TR7 une experte valide : statut, relectrice et date conservés, décision au journal d’audit', as(eva, `select public.review_transmission('${t1.out}', 'validee', 'Conforme au tableau Alto');`).ok
    && asService(`select status || '|' || reviewed_by || '|' || (reviewed_at is not null) from public.transmissions where id = '${t1.out}';`).out === `validee|${eva.id}|true`
    && asService(`select count(*) from public.audit_logs where action = 'transmission.validee' and target = '${t1.out}';`).out === '1');
  check('TR8 une seule décision : on ne revalide ni ne rejette une transmission déjà relue', /déjà relue/.test(as(ana, `select public.review_transmission('${t1.out}', 'rejetee', 'Changement d’avis');`).err));
  check('TR9 validée : visible des membres, et plus supprimable par son auteur', as(ana, `select count(*) from public.transmissions where status = 'validee';`).out === '1' && as(tom, `delete from public.transmissions where id = '${t1.out}';`).ok && asService(`select count(*) from public.transmissions where id = '${t1.out}';`).out === '1');
  check('TR10 rien n’entre dans le référentiel des documents (knowledge_nodes inchangé)', asService(`select count(*) from public.knowledge_nodes where org_id = '${orgT}';`).out === '0');
}

// ---------- Accès sans lien d'invitation (013) : rattachement par adresse ou domaine, pass d'équipe éphémère ----------
{
  const m13 = psql(file('supabase/migrations/013_access.sql'));
  check('AC0 la migration 013 s’applique et peut être rejouée', m13.ok && psql(file('supabase/migrations/013_access.sql')).ok, m13.err.slice(0, 300));
  const P = (n, email) => ({ id: `00000000-0000-0000-0000-0000000000${n}`, email });
  const boss = P(40, 'boss@fournil.fr'), mgr = P(41, 'mgr@fournil.fr'), lea = P(42, 'lea@fournil.fr'), noe = P(43, 'noe@fournil.fr'), sam = P(44, 'sam@gmail.com'),
    zoe = P(45, 'zoe@fournil.fr'), max = P(46, 'max@ailleurs.fr'), ivy = P(47, 'ivy@ailleurs.fr');
  psql(`insert into auth.users (id, email, email_confirmed_at) values ${[boss, mgr, lea, sam, zoe, max, ivy].map((u) => `('${u.id}', '${u.email}', now())`).join(',')}, ('${noe.id}', '${noe.email}', null);`);
  const org = as(boss, `select public.create_organization('Fournil', 'retail');`).out;
  const site = as(boss, `select public.save_unit('${org}', 'site', 'Fournil Bastille');`);
  const unit = site.ok ? site.out : null;
  check('AC1 un administrateur autorise une adresse (avec un rôle) et un domaine', as(boss, `select public.add_access_rule('${org}', 'email', 'MGR@fournil.fr', 'manager');`).ok
    && as(boss, `select public.add_access_rule('${org}', 'domain', '@Fournil.fr', 'member'${unit ? `, '${unit}'` : ''});`).ok);
  check('AC2 un domaine de messagerie publique est refusé', /messagerie publique/.test(as(boss, `select public.add_access_rule('${org}', 'domain', 'gmail.com');`).err));
  check('AC3 le rôle d’administrateur ne s’attribue jamais automatiquement', !as(boss, `select public.add_access_rule('${org}', 'email', 'x@fournil.fr', 'admin');`).ok);
  const claim = (u) => as(u, 'select org_name || \'|\' || role from public.claim_memberships();');
  check('AC4 adresse autorisée et vérifiée : rattachée à la connexion, avec le rôle prévu (règle nominative prioritaire sur le domaine)', claim(mgr).out === 'Fournil|manager');
  check('AC5 même domaine : rattachée comme collaboratrice, sur le site prévu', claim(lea).out === 'Fournil|member' && (!unit || asService(`select unit_id from public.memberships where org_id = '${org}' and user_id = '${lea.id}';`).out === unit));
  check('AC6 adresse non vérifiée : rien, même si le domaine est autorisé', claim(noe).out === '' && asService(`select count(*) from public.memberships where org_id = '${org}' and user_id = '${noe.id}';`).out === '0');
  check('AC7 autre domaine : rien', claim(max).out === '');
  check('AC8 un second appel ne rattache pas deux fois ; une personne suspendue ne revient pas par une règle',
    claim(lea).out === '' && asService(`update public.memberships set status = 'suspended' where org_id = '${org}' and user_id = '${lea.id}'; select 1;`).ok && claim(lea).out === ''
    && asService(`select status from public.memberships where org_id = '${org}' and user_id = '${lea.id}';`).out === 'suspended');
  check('AC9 un collaborateur ne voit ni ne modifie les règles ; un manager ne peut pas autoriser un domaine',
    as(lea, 'select count(*) from public.org_access_rules;').out === '0' && /domaine entier/.test(as(mgr, `select public.add_access_rule('${org}', 'domain', 'fournil-bis.fr');`).err)
    && as(mgr, 'select count(*) from public.org_access_rules;').out === '2');
  check('AC10 rattachements inscrits au journal d’audit', asService(`select count(*) from public.audit_logs where org_id = '${org}' and action = 'membre.rattache_auto';`).out === '2');

  // Pass d'équipe
  const mk = (u, args) => as(u, `select code || '|' || id from public.create_team_pass('${org}'${args ? `, ${args}` : ''});`);
  const p1 = mk(mgr, `15, 2${unit ? `, '${unit}'` : ', null'}, 'Briefing du matin'`);
  const [code, pid] = p1.out.split('|');
  check('AC11 un manager crée un pass : code de 6 caractères sans ambiguïté (ni 0, O, 1, I)', p1.ok && /^[A-HJ-NP-Z2-9]{6}$/.test(code), p1.err || code);
  check('AC12 un collaborateur ne peut pas créer de pass ; durée et places sont bornées', !mk(lea).ok && !mk(mgr, '90').ok && !mk(mgr, '15, 0').ok);
  check('AC13 l’empreinte du code n’est lisible par personne, même un administrateur', !as(boss, 'select code_hash from public.team_passes;').ok && as(boss, 'select count(*) from public.team_passes;').out === '1');
  const redeem = (u, c) => as(u, `select status || '|' || coalesce(org_name, '') || '|' || coalesce(unit_name, '') from public.redeem_team_pass('${c}');`).out;
  check('AC14 le code saisi en minuscules avec un tiret fonctionne : la personne entre comme collaboratrice, sur le bon site', redeem(max, `${code.slice(0, 3).toLowerCase()}-${code.slice(3).toLowerCase()}`).startsWith('ok|Fournil|')
    && asService(`select role from public.memberships where org_id = '${org}' and user_id = '${max.id}';`).out === 'member');
  check('AC15 déjà membre : rien n’est consommé', redeem(mgr, code).startsWith('deja_membre') && asService(`select uses from public.team_passes where id = '${pid}';`).out === '1');
  check('AC16 places épuisées : refusé', redeem(sam, code).startsWith('ok') && redeem(ivy, code).startsWith('invalide'));
  const p2 = mk(boss, '15, 10').out.split('|');
  as(mgr, `select public.revoke_team_pass('${p2[1]}');`);
  check('AC17 un pass révoqué ne marche plus', redeem(zoe, p2[0]).startsWith('invalide'));
  const p3 = mk(boss, '1, 10').out.split('|');
  asService(`update public.team_passes set expires_at = now() - interval '1 second' where id = '${p3[1]}';`);
  check('AC18 un pass expiré ne marche plus', redeem(zoe, p3[0]).startsWith('invalide'));
  for (let i = 0; i < 8; i++) redeem(zoe, 'ZZZZZZ');
  const p4 = mk(boss, '15, 10').out.split('|');
  check('AC19 au-delà de 10 essais ratés en une heure, même un bon code est refusé (essais au hasard bloqués)', redeem(zoe, p4[0]).startsWith('trop_de_tentatives'));
  check('AC20 une autre organisation ne voit ni pass ni règle', as(ivy, 'select count(*) from public.team_passes;').out === '0' && as(ivy, 'select count(*) from public.org_access_rules;').out === '0');
  check('AC21 entrées par pass inscrites au journal d’audit', asService(`select count(*) from public.audit_logs where org_id = '${org}' and action = 'membre.rattache_pass';`).out === '2');
}

// ---------- 014 : suppression du compte (docs/audit-maturite.md D-01, G-03) ----------
{
  const m14 = psql(file('supabase/migrations/014_account_deletion.sql'));
  check('DEL0 la migration 014 s’applique et peut être rejouée', m14.ok && psql(file('supabase/migrations/014_account_deletion.sql')).ok, m14.err.slice(0, 300));
  const q = (sql) => asService(sql).out;
  check('DEL1 plus aucune référence facultative vers un compte ne bloque sa suppression (toutes en « on delete set null »)',
    q(`select count(*) from pg_constraint c join pg_attribute a on a.attrelid = c.conrelid and a.attnum = c.conkey[1] where c.contype = 'f' and c.confrelid = 'auth.users'::regclass and c.confdeltype = 'a' and not a.attnotnull;`) === '0'
    && Number(q(`select count(*) from pg_constraint where contype = 'f' and confrelid = 'auth.users'::regclass and confdeltype = 'n';`)) > 10);
  check('DEL2 arbor_private.pass_attempts a sa RLS (G-03)', q(`select relrowsecurity from pg_class where oid = 'arbor_private.pass_attempts'::regclass;`) === 't');
  const solo = '00000000-0000-0000-0000-0000000000d1';
  psql(`insert into auth.users values ('${solo}', 'solo@exemple.fr'); insert into public.ai_calls (user_id, mode, model) values ('${solo}', 'socratique', 'm');`);
  const del = psql(`delete from auth.users where id = '${solo}';`);
  check('DEL3 compte Learning seul : supprimé, ses appels au tuteur partent avec lui', del.ok && q(`select count(*) from public.ai_calls where user_id = '${solo}';`) === '0', del.err);
  const creator = q('select created_by from public.organizations order by created_at limit 1;');
  const del2 = psql(`delete from auth.users where id = '${creator}';`);
  check('DEL4 sans préparation, la base refuse toujours de supprimer la personne propriétaire : une organisation garde un propriétaire', !del2.ok && /organizations_created_by_fkey/.test(del2.err) && psql(`select count(*) from auth.users where id = '${creator}';`).out === '1', del2.err.slice(0, 160));
}

// ---------- 015 : suppression du compte, cas restants (D-01b) ----------
{
  const m15 = psql(file('supabase/migrations/015_account_deletion_owners.sql'));
  check('DEL5 la migration 015 s’applique et peut être rejouée', m15.ok && psql(file('supabase/migrations/015_account_deletion_owners.sql')).ok, m15.err.slice(0, 300));
  const q = (sql) => asService(sql).out;
  check('DEL6 seule organizations.created_by reste une référence obligatoire qui bloque la suppression',
    q(`select string_agg(t.relname || '.' || a.attname, ',') from pg_constraint c join pg_class t on t.oid = c.conrelid join pg_attribute a on a.attrelid = c.conrelid and a.attnum = c.conkey[1] where c.contype = 'f' and c.confrelid = 'auth.users'::regclass and c.confdeltype = 'a';`) === 'organizations.created_by');
  const id = (n) => `00000000-0000-0000-0000-0000000000${n}`;
  const [own, adm, mem, solo] = [id('e1'), id('e2'), id('e3'), id('e4')];
  const [orgA, orgB] = ['00000000-0000-0000-0000-00000000aa01', '00000000-0000-0000-0000-00000000aa02'];
  psql(`insert into auth.users values ('${own}', 'own@x.fr'), ('${adm}', 'adm@x.fr'), ('${mem}', 'mem@x.fr'), ('${solo}', 'solo2@x.fr');
    insert into public.organizations (id, name, created_by) values ('${orgA}', 'Atelier A', '${own}'), ('${orgB}', 'Atelier B', '${solo}');
    insert into public.memberships (org_id, user_id, role, created_at) values ('${orgA}', '${own}', 'admin', now() - interval '3 days'), ('${orgA}', '${adm}', 'admin', now() - interval '2 days'), ('${orgA}', '${mem}', 'member', now() - interval '4 days'), ('${orgB}', '${solo}', 'admin', now()), ('${orgB}', '${mem}', 'member', now());
    insert into public.transmissions (org_id, author, title, situation, steps, status, reviewed_by, reviewed_at) values ('${orgA}', '${own}', 'Pétrir sans déchirer', 'Pâte trop sèche le matin en hiver', '["a","b"]', 'validee', '${adm}', now());
    insert into public.sources (org_id, title, created_by) values ('${orgA}', 'Fiche four', '${own}');`);
  check('DEL7 la préparation est réservée au service : un membre ne peut pas l’appeler', !as({ id: mem, email: 'mem@x.fr' }, `select public.account_deletion_prepare('${own}');`).ok);
  check('DEL8 seule administratrice active d’une organisation : refus, rien ne change', q(`select public.account_deletion_prepare('${solo}');`) === 'owner'
    && q(`select created_by from public.organizations where id = '${orgB}';`) === solo && psql(`delete from auth.users where id = '${solo}';`).ok === false);
  check('DEL9 propriétaire avec un autre administrateur : la propriété passe à cet administrateur (pas au simple membre plus ancien)', q(`select public.account_deletion_prepare('${own}');`) === 'ok'
    && q(`select created_by from public.organizations where id = '${orgA}';`) === adm);
  check('DEL10 le transfert est inscrit au journal d’audit', q(`select count(*) from public.audit_logs where org_id = '${orgA}' and action = 'organisation.propriete_transferee' and target = '${adm}';`) === '1');
  const d = psql(`delete from auth.users where id = '${own}';`);
  check('DEL11 la suppression aboutit ; la transmission validée et le document restent, sans auteur', d.ok
    && q(`select count(*) || '|' || count(author) from public.transmissions where org_id = '${orgA}';`) === '1|0'
    && q(`select count(*) || '|' || count(created_by) from public.sources where org_id = '${orgA}';`) === '1|0', d.err.slice(0, 200));
  check('DEL12 l’adhésion de la personne partie disparaît, celles des autres restent', q(`select string_agg(user_id::text, ',' order by user_id) from public.memberships where org_id = '${orgA}';`) === [adm, mem].sort().join(','));
  check('DEL13 le journal d’audit est conservé après la suppression', Number(q(`select count(*) from public.audit_logs where org_id = '${orgA}';`)) >= 1);
  const admU = { id: adm, email: 'adm@x.fr' };
  check('DEL14 transfert volontaire : réservé à la propriétaire, vers un membre actif qui devient administrateur',
    !as({ id: mem, email: 'mem@x.fr' }, `select public.transfer_ownership('${orgA}', '${mem}');`).ok
    && !as(admU, `select public.transfer_ownership('${orgA}', '${solo}');`).ok
    && as(admU, `select public.transfer_ownership('${orgA}', '${mem}');`).ok
    && q(`select created_by || '|' || (select role from public.memberships where org_id = '${orgA}' and user_id = '${mem}') from public.organizations where id = '${orgA}';`) === `${mem}|admin`);
  check('DEL15 une nouvelle transmission garde son auteur obligatoire côté écriture (politique inchangée)', !as(admU, `insert into public.transmissions (org_id, author, title, situation, steps) values ('${orgA}', null, 'Sans auteur', 'Situation de test assez longue', '["a","b"]');`).ok);
}

// ---------- 016 : synchronisation Learning entre appareils (docs/sync-learning.md) ----------
{
  const m16 = psql(file('supabase/migrations/016_learning_sync.sql'));
  check('SY0 la migration 016 s’applique et peut être rejouée', m16.ok && psql(file('supabase/migrations/016_learning_sync.sql')).ok, m16.err.slice(0, 300));
  const J = (r) => { try { return JSON.parse(r.out); } catch (e) { return { err: r.err }; } };
  const push = (u, items) => J(as(u, `select public.sync_push('${JSON.stringify(items).replace(/'/g, "''")}'::jsonb);`));
  const pull = (u, since = 0, lim = 500) => J(as(u, `select public.sync_pull(${since}, ${lim});`));
  const s1 = { kind: 'subject', id: 'sujetabc1', base: 0, payload: { title: 'Volcans', v: 1 }, device: 'tel' };
  const r1 = push(bob, [s1, { kind: 'obs', id: 'obs00001', base: 0, payload: { nid: 'n1', outcome: 'juste' } }]);
  check('SY1 premier envoi : cours et observation acceptés en version 1', r1.accepted && r1.accepted.length === 2 && r1.accepted.every((a) => a.version === 1) && r1.conflicts.length === 0 && r1.rev === 2, JSON.stringify(r1).slice(0, 200));
  check('SY2 cloisonnement : une autre personne ne voit rien (lecture directe ni sync_pull)', as(carla, 'select count(*) from public.learning_sync;').out === '0' && pull(carla).items.length === 0);
  check('SY3 aucune écriture directe dans la table, même sur ses propres lignes', !as(bob, `update public.learning_sync set payload = '{"x":1}' where user_id = '${bob.id}';`).ok
    && !as(bob, `insert into public.learning_sync (user_id, kind, item_id, version, rev, payload) values ('${bob.id}', 'subject', 'zz', 1, 99, '{}');`).ok);
  const r2 = push(bob, [{ ...s1, base: 1, payload: { title: 'Volcans', v: 2 }, device: 'pc' }]);
  check('SY4 écriture basée sur la version courante : acceptée en version 2', r2.accepted.length === 1 && r2.accepted[0].version === 2);
  const r3 = push(bob, [{ ...s1, base: 1, payload: { title: 'Volcans', v: 'perime' }, device: 'tel' }]);
  check('SY5 écriture basée sur une version périmée : refusée, le serveur renvoie sa version (rien n’est écrasé)', r3.accepted.length === 0 && r3.conflicts.length === 1 && r3.conflicts[0].version === 2 && r3.conflicts[0].payload.v === 2);
  const r4 = push(bob, [{ kind: 'obs', id: 'obs00001', base: 0, payload: { nid: 'n1', outcome: 'faux' } }]);
  check('SY6 une observation renvoyée deux fois ne crée pas de doublon et n’est pas modifiée', r4.accepted.length === 1 && asService(`select payload->>'outcome' || '|' || count(*) over () from public.learning_sync where kind = 'obs' and user_id = '${bob.id}';`).out === 'juste|1');
  const p1 = pull(bob, 0);
  check('SY7 sync_pull depuis 0 : tout, dans l’ordre des révisions', p1.items.length === 2 && p1.items[0].rev < p1.items[1].rev && p1.rev === p1.head);
  const before = p1.rev;
  push(bob, [{ kind: 'subject', id: 'sujetabc1', base: 2, deleted: true }]);
  const p2 = pull(bob, before);
  check('SY8 suppression : pierre tombale visible des autres appareils, contenu effacé du serveur', p2.items.length === 1 && p2.items[0].deleted === true && p2.items[0].payload === null);
  check('SY9 pagination : « more » se déduit de rev < head', (() => { const p = pull(bob, 0, 1); return p.items.length === 1 && p.rev < p.head; })());
  check('SY10 lot trop gros ou élément invalide refusé', !as(bob, `select public.sync_push((select jsonb_agg(jsonb_build_object('kind','obs','id','o'||g,'base',0,'payload','{}'::jsonb)) from generate_series(1,201) g));`).ok
    && !as(bob, `select public.sync_push('[{"kind":"subject","id":"../x","base":0,"payload":{}}]');`).ok
    && !as(bob, `select public.sync_push('[{"kind":"subject","id":"ok1234","base":0}]');`).ok);
  check('SY11 un anonyme ne peut ni envoyer ni lire', !psql(`set role anon; select public.sync_push('[]');`).ok && !psql(`set role anon; select public.sync_pull(0, 10);`).ok);
  const n = as(bob, 'select public.sync_forget();').out;
  check('SY12 « effacer mes données synchronisées » : tout part, la révision continue de croître', n === '2' && asService(`select count(*) from public.learning_sync where user_id = '${bob.id}';`).out === '0'
    && push(bob, [{ kind: 'profile', id: 'me', base: 0, payload: { xp: 1 } }]).rev > before);
  const tmp = '00000000-0000-0000-0000-0000000000f1';
  psql(`insert into auth.users values ('${tmp}', 'tmp@x.fr');`);
  push({ id: tmp, email: 'tmp@x.fr' }, [{ kind: 'settings', id: 'me', base: 0, payload: { dailyGoal: 20 } }]);
  check('SY13 suppression du compte : ses données synchronisées partent avec lui', psql(`delete from auth.users where id = '${tmp}';`).ok && asService(`select count(*) from public.learning_sync where user_id = '${tmp}';`).out === '0');
}

// ---------- 017 : offre de chaque personne (quotas par offre, B-02) ----------
{
  const m17 = psql(file('supabase/migrations/017_entitlements.sql'));
  check('EN0 la migration 017 s’applique et peut être rejouée', m17.ok && psql(file('supabase/migrations/017_entitlements.sql')).ok, m17.err.slice(0, 300));
  check('EN1 une personne ne peut pas s’accorder une offre elle-même', !as(bob, `insert into public.entitlements (user_id, plan) values ('${bob.id}', 'plus');`).ok);
  asService(`insert into public.entitlements (user_id, plan, source, note) values ('${bob.id}', 'plus', 'manuel', 'pilote');`);
  check('EN2 le service accorde une offre ; la personne la lit, les autres non', as(bob, 'select plan from public.entitlements;').out === 'plus' && as(carla, 'select count(*) from public.entitlements;').out === '0');
  check('EN3 ni modification ni suppression par la personne', !as(bob, `update public.entitlements set valid_until = null;`).ok && as(bob, 'delete from public.entitlements returning 1;').out === '' && asService(`select count(*) from public.entitlements where user_id = '${bob.id}';`).out === '1');
  check('EN4 offre inconnue refusée (seule « plus » existe ; « free » = pas de ligne)', !asService(`insert into public.entitlements (user_id, plan) values ('${carla.id}', 'or');`).ok);
}

// ---------- 018 : abonnements Stripe ----------
{
  const m18 = psql(file('supabase/migrations/018_billing.sql'));
  check('BI0 la migration 018 s’applique et peut être rejouée, sans toucher aux offres existantes', m18.ok && psql(file('supabase/migrations/018_billing.sql')).ok && asService(`select source from public.entitlements where user_id = '${bob.id}';`).out === 'manuel', m18.err.slice(0, 300));
  const ins = asService(`insert into public.billing_customers values ('${bob.id}', 'cus_Bob1', now()), ('${carla.id}', 'cus_Carla1', now());
    insert into public.billing_subscriptions (stripe_subscription_id, user_id, stripe_customer_id, stripe_price_id, plan, billing_interval, status, current_period_end)
      values ('sub_Bob1', '${bob.id}', 'cus_Bob1', 'price_m', 'plus', 'month', 'active', now() + interval '30 days');
    insert into public.billing_events (stripe_event_id, type, user_id, status) values ('evt_1', 'invoice.paid', '${bob.id}', 'traite');`);
  check('BI1 le serveur enregistre client, abonnement et événement', ins.ok, ins.err.slice(0, 300));
  check('BI2 chacun lit son abonnement et son client, jamais ceux des autres', as(bob, 'select status from public.billing_subscriptions;').out === 'active' && as(carla, 'select count(*) from public.billing_subscriptions;').out === '0' && as(carla, 'select stripe_customer_id from public.billing_customers;').out === 'cus_Carla1');
  check('BI3 personne ne crée ni ne modifie un abonnement depuis le navigateur', !as(carla, `insert into public.billing_subscriptions (stripe_subscription_id, user_id, stripe_customer_id, status) values ('sub_Fake1', '${carla.id}', 'cus_Carla1', 'active');`).ok && !as(bob, `update public.billing_subscriptions set status = 'active', current_period_end = now() + interval '10 years';`).ok && !as(bob, `insert into public.billing_customers values ('${bob.id}', 'cus_Other', now());`).ok);
  check('BI4 le journal des événements Stripe est réservé au serveur', !as(bob, 'select count(*) from public.billing_events;').ok && !psql('set role anon; select count(*) from public.billing_subscriptions;').ok);
  check('BI5 identifiants Stripe et statuts contrôlés (format, valeurs connues)', !asService(`insert into public.billing_customers values ('${dan.id}', 'pas-un-client', now());`).ok && !asService(`insert into public.billing_subscriptions (stripe_subscription_id, user_id, stripe_customer_id, status) values ('sub_X1', '${dan.id}', 'cus_X', 'gratuit_a_vie');`).ok);
  check('BI6 un client Stripe ne peut pas être relié à deux personnes', !asService(`insert into public.billing_customers values ('${dan.id}', 'cus_Bob1', now());`).ok);
  check('BI7 l’offre garde le lien vers l’abonnement qui l’a ouverte', asService(`update public.entitlements set stripe_subscription_id = 'sub_Bob1' where user_id = '${bob.id}' returning 1;`).out === '1');
}

// ---------- Tables du tuteur (001, 002) toujours protégées ----------
check('T1 le journal des appels accepte les nouvelles tâches de génération', psql(`insert into public.ai_calls (user_id, mode, model) values ('${bob.id}', 'enrichir', 'm');`).ok);
check('T2 un utilisateur ne lit pas les compteurs des autres', as(carla, 'select count(*) from public.ai_calls;').out === '0' && as(bob, 'select count(*) from public.ai_calls;').out === '2');

stop();
fs.rmSync(dir, { recursive: true, force: true });
console.log(failed ? `\n${failed} test(s) en échec` : '\nTous les tests passent');
process.exit(failed ? 1 : 0);
