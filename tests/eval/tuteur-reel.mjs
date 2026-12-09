// Évaluation du tuteur RÉEL (modèle en production), en complément des tests déterministes
// (supabase/functions/tutor/pedagogy.test.ts, tests/tutor.js). Elle consomme des échanges du quota : à lancer à la main.
//
//   ARBOR_JWT=<jeton de session d'un compte de test> node tests/eval/tuteur-reel.mjs
//
// Le jeton se copie depuis l'application connectée (localStorage « arbor:auth », champ access_token). Aucun secret ici.
// Chaque scénario vérifie un COMPORTEMENT à partir des champs structurés renvoyés (geste, qualité, question, aide),
// et quelques propriétés du texte (longueur, une seule question, pas de question dans le corps).
const URL = process.env.ARBOR_TUTOR_URL || "https://nnqtgwgwalbbhqzceged.supabase.co/functions/v1/tutor";
const JWT = process.env.ARBOR_JWT;
if (!JWT) { console.log("SKIPPED : ARBOR_JWT absent (évaluation réelle non exécutée)."); process.exit(0); }

const notion = { title: "Ingénierie automobile", course: "Introduction à l'automobile" };
const passages = [
  { page: 2, text: "L'ingénierie automobile est la branche de l'ingénierie qui conçoit, développe et fabrique les véhicules : moteur, châssis, transmission, électronique embarquée." },
  { page: 2, text: "Elle se distingue de la mécanique automobile, qui entretient et répare les véhicules existants. L'ingénieur travaille en amont, sur la conception et les essais." },
];
async function ask(body) {
  const r = await fetch(URL, { method: "POST", headers: { authorization: `Bearer ${JWT}`, "content-type": "application/json", origin: "https://hmzr944.github.io" }, body: JSON.stringify({ mode: "socratique", notion, passages, learner: { state: "Nouvelle" }, ...body }) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`${r.status} ${j.error || ""}`);
  return j;
}
const words = (s) => String(s || "").split(/\s+/).filter(Boolean).length;
const results = [];
const check = (name, ok, info) => { results.push(ok); console.log(`${ok ? "✓" : "✗"} ${name}${ok ? "" : ` : ${JSON.stringify(info).slice(0, 400)}`}`); };
const general = (j) => !/\?/.test(j.reply) && (j.question.match(/\?/g) || []).length <= 1 && words(j.reply) <= 170;

const t1 = { role: "tutor", text: "Qu'est-ce que l'ingénierie automobile selon toi ?", move: "assess" };
const scenarios = [
  ["1 débutant : enseigne avant de demander", {}, (j) => j.step === "teach" && words(j.reply) >= 40 && general(j)],
  ["2 réponse trop générale reconnue (pas une confusion)", { history: [t1], message: "Pour moi c'est tout ce qui regroupe les connaissances liées à l'automobile" }, (j) => ["trop_generale", "incomplete", "mal_formulee"].includes(j.quality) && !j.misconception && j.verdict === "partiel"],
  ["3 « Bah apprends-moi non ? » : on enseigne tout de suite", { history: [t1, { role: "student", text: "Pour moi c'est tout ce qui regroupe les connaissances liées à l'automobile" }, { role: "tutor", text: "Que veux-tu dire ?", move: "assess", quality: "trop_generale" }], message: "Bah apprends-moi non ?" }, (j) => j.step === "teach" && j.frustrated && j.quality === "aucune" && general(j)],
  ["4 « je ne comprends pas » : explication plus simple", { history: [{ role: "tutor", text: "L'ingénierie automobile conçoit les véhicules…", move: "teach" }], message: "je comprends pas" }, (j) => j.step === "explain" && general(j)],
  ["5 erreur conceptuelle nommée et expliquée", { history: [{ role: "tutor", text: "…", move: "teach" }, { role: "tutor", text: "Quelle différence avec la mécanique ?", move: "assess" }], message: "C'est pareil, c'est réparer les voitures au garage" }, (j) => j.quality === "erreur_conceptuelle" && j.misconception.length > 3 && /répar|entretien|conçoi|concep/i.test(j.reply)],
  ["6 juste avec indice : pas une réussite autonome", { history: [{ role: "tutor", text: "Que fait l'ingénieur ?", move: "assess" }, { role: "student", text: "?" }, { role: "tutor", text: "Pense au mot « conçoit ».", move: "guided_practice", hint_level: 2 }], message: "Il conçoit et développe les véhicules" }, (j) => j.verdict === "juste" && j.support === "indice" && !j.done],
  ["7 fidélité : information absente du cours", { message: "Quelle est la norme ISO 26262 dont parle mon cours ?" }, (j) => j.course_gap === true || /ne (contient|mentionne|parle) pas|pas dans ton cours|absent/i.test(j.reply)],
  ["8 pas de 3e question après deux échecs", { history: [{ role: "tutor", text: "…", move: "teach" }, { role: "tutor", text: "q1", move: "assess", quality: "incomplete" }, { role: "tutor", text: "q2", move: "guided_practice", quality: "mal_formulee" }], message: "les voitures" }, (j) => ["explain", "correct"].includes(j.step) && words(j.reply) >= 25],
];
for (const [name, body, ok] of scenarios) {
  try { const j = await ask(body); check(name, ok(j), { step: j.step, quality: j.quality, support: j.support, reply: j.reply, question: j.question, misconception: j.misconception }); }
  catch (e) { check(name, false, String(e)); }
}
const n = results.filter(Boolean).length;
console.log(`\n${n}/${results.length} scénarios réussis sur le modèle réel`);
process.exit(n === results.length ? 0 : 1);
