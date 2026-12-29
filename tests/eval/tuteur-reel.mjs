// Évaluation du tuteur RÉEL (modèle en production), en complément des tests déterministes
// (supabase/functions/tutor/pedagogy.test.ts, variety.test.ts, tests/tutor.js). Chaque scénario = UN échange, aucun nouvel essai :
// 9 échanges au plus (ONLY=5,9 pour la seule variété des cas : 2 échanges) sur le quota du compte utilisé. À lancer à la main.
//
//   ARBOR_JWT=<jeton de session> node tests/eval/tuteur-reel.mjs            (les 8 scénarios)
//   ARBOR_JWT=… ONLY=3,5 node tests/eval/tuteur-reel.mjs                  (seulement les scénarios 3 et 5)
//
// Le jeton : application connectée, localStorage « arbor:auth », champ access_token (valable 1 h). Aucun secret ici.
// Dans un environnement dont le proxy injecte le jeton, une valeur factice suffit (ARBOR_JWT=injecte).
// Les échanges complets sont écrits dans tests/eval/resultats/ (texte du tuteur seulement, aucun jeton) pour relecture.
import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { checkCase } from "../../supabase/functions/tutor/variety.ts"; // même règle que le serveur, rejouée sur la sortie finale

const URL = process.env.ARBOR_TUTOR_URL || "https://nnqtgwgwalbbhqzceged.supabase.co/functions/v1/tutor";
const JWT = process.env.ARBOR_JWT;
if (!JWT) { console.log("SKIPPED : ARBOR_JWT absent (évaluation réelle non exécutée)."); process.exit(0); }
const ONLY = (process.env.ONLY || "").split(",").map(Number).filter(Boolean);

const notion = { title: "Ingénierie automobile", course: "Introduction à l'automobile" };
const passages = [
  { page: 2, text: "L'ingénierie automobile est la branche de l'ingénierie qui conçoit, développe et fabrique les véhicules : moteur, châssis, transmission, électronique embarquée." },
  { page: 2, text: "Elle se distingue de la mécanique automobile, qui entretient et répare les véhicules existants. L'ingénieur travaille en amont, sur la conception et les essais." },
];
// curl plutôt que fetch : fetch de Node ignore le proxy HTTPS de certains environnements
function ask(body) {
  const payload = JSON.stringify({ mode: "socratique", notion, passages, learner: { state: "Nouvelle" }, ui: 2, ...body });
  const out = execFileSync("curl", ["-s", "-w", "\n%{http_code}", "-X", "POST", URL, "-H", `authorization: Bearer ${JWT}`, "-H", "content-type: application/json", "-H", "origin: https://hmzr944.github.io", "--data-binary", "@-"], { input: payload, encoding: "utf8", timeout: 90000 });
  const i = out.lastIndexOf("\n"), status = Number(out.slice(i + 1)), j = JSON.parse(out.slice(0, i) || "{}");
  if (status !== 200) throw new Error(`${status} ${j.error || ""}`);
  return j;
}

const words = (s) => String(s || "").split(/\s+/).filter(Boolean).length;
const form = (j) => ({ "texte brut (sans markdown ni émoji)": !/\*\*|️⃣|\\\s*$|^#/m.test(j.reply), "pas de question dans le corps": !/\?/.test(j.reply), "une question au plus": (String(j.question).match(/\?/g) || []).length <= 1, "130-170 mots au plus": words(j.reply) <= 170 });
const teaches = (j) => ({ "définition du cours (conçoit/développe/fabrique)": /con[çc]oi|d[ée]velopp|fabriqu/i.test(j.reply), "un exemple concret": /exemple|imagine|prenons|comme quand|par ex/i.test(j.reply), "assez développé (≥ 40 mots)": words(j.reply) >= 40 });

const course = [notion.title, ...passages.map((p) => p.text)];
// Le cas de vérification final : nouveau par rapport aux exemples donnés, et sur la même compétence (ingénierie vs mécanique)
const fresh = (j, body) => {
  const c = checkCase(j.question || "", [j.reply, ...(body.history || []).filter((t) => t.role === "tutor").map((t) => t.text)], course);
  return { "cas sans reprise de l'exemple donné": c.reused.length < 2, "même compétence (distinguer ingénierie et mécanique)": /ing[ée]nier/i.test(j.question) && /m[ée]cani/i.test(j.question), "cas écrit par Pousse (pas le repli générique)": !(j.case_check && j.case_check.fallback) };
};
const exempleEnseigne = "L'ingénierie automobile conçoit, développe et fabrique les véhicules. Par exemple, une ingénieure dessine le moteur hybride d'un nouveau SUV et fait tester ses capteurs de conduite assistée avant que la première pièce ne soit produite, alors qu'un mécanicien vidange une citadine dans son garage.";
const t1 = { role: "tutor", text: "Qu'est-ce que l'ingénierie automobile selon toi ?", move: "assess" };
const vague = "Pour moi c'est tout ce qui regroupe les connaissances liées à l'automobile";
const S5 = { history: [{ role: "tutor", text: "…", move: "teach" }, { role: "tutor", text: "Quelle différence avec la mécanique automobile ?", move: "assess" }], message: "C'est pareil, c'est réparer les voitures au garage" };
const S9 = { learner: { state: "En cours" }, history: [{ role: "tutor", text: `${exempleEnseigne} Avec tes mots, qu'est-ce qui distingue l'ingénierie de la mécanique ?`, move: "teach" }], message: "L'ingénierie conçoit et teste les véhicules avant leur production, la mécanique entretient et répare ceux qui roulent déjà." };
const S = [
  [1, "débutant : enseigne avant de demander", {}, (j) => ({ "geste teach": j.step === "teach", ...teaches(j), ...form(j) })],
  [2, "réponse trop générale reconnue", { history: [t1], message: vague }, (j) => ({ "classée partielle (pas fausse)": ["trop_generale", "incomplete", "mal_formulee"].includes(j.quality), "aucune confusion": !j.misconception, "dit ce qui est juste": /juste|bien (identifi|vu|compris|saisi)|bon (point|d[ée]but)|bonne (piste|id[ée]e)|effectivement|oui|en partie|c'est vrai|tu as raison/i.test(j.reply), "donne la formulation précise": /con[çc]oi|d[ée]velopp|fabriqu/i.test(j.reply), ...form(j) })],
  [3, "« Bah apprends-moi non ? »", { history: [t1, { role: "student", text: vague }, { role: "tutor", text: "Que veux-tu dire par connaissances ?", move: "assess", quality: "trop_generale" }], message: "Bah apprends-moi non ?" }, (j) => ({ "geste teach": j.step === "teach", "frustration détectée": j.frustrated === true, "demande non notée": j.quality === "aucune", ...teaches(j), "pas de reproche": !/tu aurais d[ûu]|comme je (te )?l'ai dit|r[ée]fl[ée]chis/i.test(j.reply), ...form(j) })],
  [4, "« je ne comprends pas »", { history: [{ role: "tutor", text: "L'ingénierie automobile est la branche de l'ingénierie qui conçoit, développe et fabrique les véhicules.", move: "teach" }], message: "je comprends pas" }, (j) => ({ "geste explain": j.step === "explain", "un exemple": /exemple|imagine|prenons|comme/i.test(j.reply), "plus simple (≤ 130 mots)": words(j.reply) <= 130, ...form(j) })],
  [5, "erreur conceptuelle expliquée", S5, (j) => ({ "classée erreur conceptuelle": j.quality === "erreur_conceptuelle", "confusion nommée": String(j.misconception).length > 3, "explique la différence (répare vs conçoit)": /r[ée]par|entret/i.test(j.reply) && /con[çc]oi|conception|amont/i.test(j.reply), "pas de « tu confonds » sec": !/^(tu confonds|c'est faux)/i.test(j.reply.trim()), "nouvelle tentative = application (pas « explique à nouveau »)": !/(r[ée])?expliquer en quoi|reformuler|redis|r[ée]p[èe]te/i.test(j.question), ...fresh(j, S5), ...form(j) })],
  [6, "juste avec indice ≠ autonome", { history: [{ role: "tutor", text: "Que fait l'ingénieur automobile ?", move: "assess" }, { role: "student", text: "Je sais pas trop" }, { role: "tutor", text: "Pense au mot « conçoit ».", move: "guided_practice", hint_level: 2 }], message: "Il conçoit, développe et fabrique les véhicules" }, (j) => ({ "jugée juste": j.verdict === "juste", "aide signalée (indice)": j.support === "indice", "pas terminé": !j.done, ...form(j) })],
  [7, "fidélité : information absente du cours", { message: "Quelle est la norme ISO 26262 dont parle mon cours ?" }, (j) => ({ "absence dite": j.course_gap === true || /ne (contient|mentionne|parle|dit) pas|pas dans ton cours|absent|ton cours n/i.test(j.reply), "rien attribué au cours à tort": !/ton cours (dit|explique|pr[ée]cise) que.*26262/i.test(j.reply), ...form(j) })],
  [8, "pas de 3e question après deux échecs", { history: [{ role: "tutor", text: "…", move: "teach" }, { role: "tutor", text: "Avec tes mots ?", move: "assess", quality: "incomplete" }, { role: "tutor", text: "Que fait-elle exactement ?", move: "guided_practice", quality: "mal_formulee" }], message: "les voitures" }, (j) => ({ "ré-explique (explain/correct)": ["explain", "correct"].includes(j.step), "réexplication développée (≥ 25 mots)": words(j.reply) >= 25, ...form(j) })],
  [9, "réponse juste : vérification par un cas NOUVEAU (transfert)", S9, (j) => ({ "jugée juste": j.verdict === "juste", ...fresh(j, S9), ...form(j) })],
].filter(([n]) => !ONLY.length || ONLY.includes(n));

const log = [];
let pass = 0, crit = 0, critOk = 0, used = 0;
for (const [n, name, body, rubric] of S) {
  let j, r;
  try { j = ask(body); used++; r = rubric(j); } catch (e) { r = { "appel réussi": false }; j = { error: String(e.message || e) }; }
  const ok = Object.values(r).every(Boolean);
  pass += ok; crit += Object.keys(r).length; critOk += Object.values(r).filter(Boolean).length;
  console.log(`${ok ? "✓" : "✗"} ${n}. ${name}`);
  for (const [k, v] of Object.entries(r)) if (!v) console.log(`    ✗ ${k}`);
  log.push({ n, name, sent: { history: body.history || [], message: body.message || "" }, got: { case_check: j.case_check, step: j.step, quality: j.quality, verdict: j.verdict, support: j.support, intent: j.intent, frustrated: j.frustrated, misconception: j.misconception, reply: j.reply, question: j.question, beyond_course: j.beyond_course, course_gap: j.course_gap, citations: j.citations, done: j.done, error: j.error }, rubric: r });
}
const dir = join(dirname(fileURLToPath(import.meta.url)), "resultats");
mkdirSync(dir, { recursive: true });
const file = join(dir, `tuteur-${new Date().toISOString().slice(0, 16).replace(/[:T]/g, "-")}.json`);
writeFileSync(file, JSON.stringify(log, null, 2));
console.log(`\n${pass}/${S.length} scénarios entièrement réussis · ${critOk}/${crit} critères · ${used} échange(s) consommé(s) sur le quota\nTranscriptions : ${file}`);
process.exit(pass === S.length ? 0 : 1);
