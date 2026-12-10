// Non-régression : le cas de vérification ne reprend pas l'exemple qui vient d'être expliqué, et teste la même
// compétence dans un contexte différent. Cas réel observé sur le modèle en production le 10/12/2026 (tutor v30).
import { assert, assertEquals } from "jsr:@std/assert@1";
import { type Deps, handle } from "./handler.ts";
import { checkCase, fallbackQuestion, splitCase } from "./variety.ts";

const notion = { title: "Ingénierie automobile", course: "Introduction à l'automobile" };
const passages = [
  { page: 2, text: "L'ingénierie automobile est la branche de l'ingénierie qui conçoit, développe et fabrique les véhicules : moteur, châssis, transmission, électronique embarquée." },
  { page: 2, text: "Elle se distingue de la mécanique automobile, qui entretient et répare les véhicules existants. L'ingénieur travaille en amont, sur la conception et les essais." },
];
const course = [notion.title, ...passages.map((p) => p.text)];
// Explication réellement renvoyée par le modèle (v30)
const explication = "Tu soulignes que les deux domaines concernent les voitures, c’est un point partagé. Cependant, l’ingénierie automobile conçoit, développe et fabrique les véhicules (moteur, châssis, transmission, électronique), alors que la mécanique automobile entretient et répare les véhicules déjà existants. Par exemple, un ingénieur travaille sur le design d’un nouveau moteur, tandis qu’un mécanicien change les plaquettes de frein d’une voiture déjà en circulation.";
const casReel = "Mini‑cas : Un technicien change les plaquettes de frein d’une voiture. Classifie l’activité du technicien qui change les plaquettes de frein : ingénierie automobile ou mécanique automobile ?";

Deno.test("variété · le cas réel observé (plaquettes de frein reprises de l'exemple) est refusé", () => {
  const c = checkCase(casReel, [explication], course);
  assertEquals(c.ok, false);
  assert(c.reused.includes("plaquet") && c.reused.includes("frein"), JSON.stringify(c.reused));
});

Deno.test("variété · même compétence, contexte nouveau : accepté", () => {
  const nouveau = "Dans un centre d'essais, une équipe mesure en soufflerie la résistance à l'air d'un prototype qui n'est pas encore commercialisé. Est-ce de l'ingénierie automobile ou de la mécanique automobile ?";
  const c = checkCase(nouveau, [explication], course);
  assertEquals([c.ok, c.anchored], [true, true], JSON.stringify(c));
  // un seul terme commun fortuit (« voiture ») ne suffit pas à parler de réutilisation
  assert(checkCase("Dans un atelier, Léa remplace la batterie d'une voiture de location tombée en panne sur une aire d'autoroute : ingénierie ou mécanique automobile ?", [explication], course).ok);
  // le vocabulaire du cours peut revenir : c'est la compétence testée
  assert(checkCase("Un ingénieur conçoit et développe un châssis plus léger pendant les essais : ingénierie automobile ou mécanique automobile ?", [explication], course).ok);
});

Deno.test("variété · contexte nouveau mais hors de la compétence : refusé", () => {
  const c = checkCase("Dans une boulangerie, le pâtissier prépare chaque matin des croissants pour ses clients fidèles du quartier : que fait-il exactement ?", [explication], course);
  assertEquals([c.ok, c.anchored], [false, false]);
});

Deno.test("variété · autre notion (réseau) : l'analogie de l'adresse postale ne peut pas servir de cas", () => {
  const net = ["Masque de sous-réseau", "Le masque désigne le nombre de bits constituant l'identifiant de réseau dans l'adresse IP."];
  const ex = "Pense à une adresse postale : la ville indique le quartier général, la rue désigne la maison précise.";
  assertEquals(checkCase("Dans une adresse postale, la ville correspond à quelle partie de l'adresse IP selon le masque ?", [ex], net).ok, false);
  assertEquals(checkCase("Une école attribue des numéros de casier : les deux premiers chiffres désignent l'étage, les suivants le casier. Quel rôle joue ici le masque du réseau ?", [ex], net).ok, true);
});

Deno.test("variété · un mini-cas écrit en fin de texte est rattaché à la question", () => {
  const s = splitCase(`${explication}\n\nMini-cas : Un technicien change les plaquettes de frein.`);
  assert(s.reply.endsWith("en circulation.") && s.lead.startsWith("Mini-cas"));
});

// Comportement de la fonction : second appel ciblé, un seul échange compté, repli sûr
const history = [{ role: "tutor", text: "Quelle différence avec la mécanique ?", move: "assess" }];
const body = { mode: "socratique", notion, passages, learner: { state: "En cours" }, ui: 2, history, message: "C'est pareil, c'est réparer les voitures" };
const req = () => new Request("http://localhost/tutor", { method: "POST", headers: { authorization: "Bearer j", origin: "https://hmzr944.github.io", "content-type": "application/json" }, body: JSON.stringify(body) });
const first = { step: "correct", quality: "erreur_conceptuelle", reply: `${explication}\n\nMini-cas : Un technicien change les plaquettes de frein d’une voiture.`, question: "Ingénierie automobile ou mécanique automobile ?", misconception: "confond conception et réparation", hint_level: 0, citations: [], beyond_course: "", course_gap: false, correct_points: [], missing: [], done: false, next_activity: "continuer" };
function deps(second: string[]) {
  const calls: { user: string; system: string }[] = [], records: { inputTokens: number }[] = [];
  const d: Deps = {
    limit: 50, origins: ["https://hmzr944.github.io"], getUser: async () => ({ id: "u" }), usedThisMonth: async () => 0,
    record: async (e) => { records.push(e); },
    callModel: async (p) => {
      calls.push({ user: p.user, system: p.system });
      const text = calls.length === 1 ? JSON.stringify(first) : JSON.stringify({ question: second[calls.length - 2] || "" });
      return { text, stop: "end_turn", model: "m", inputTokens: 100, outputTokens: 10 };
    },
  };
  return { d, calls, records };
}

Deno.test("variété · cas repris → un second appel le réécrit ; un seul échange compté (jetons cumulés)", async () => {
  const nouveau = "Dans un centre d'essais, une équipe mesure en soufflerie la résistance à l'air d'un prototype pas encore vendu : ingénierie automobile ou mécanique automobile ?";
  const { d, calls, records } = deps([nouveau]);
  const j = await (await handle(req(), d)).json();
  assertEquals(calls.length, 2);
  assert(calls[1].user.includes("refusé") && calls[1].user.includes("plaquet"), "le second appel dit pourquoi le cas est refusé");
  assertEquals(j.question, nouveau);
  assert(!/plaquettes/.test(j.reply.split("Par exemple")[0]) && !/Mini-cas/.test(j.reply), "le mini-cas d'origine a quitté le texte");
  assertEquals([j.case_check.retried, j.case_check.fallback], [true, false]);
  assertEquals(records.length, 1);
  assertEquals(records[0].inputTokens, 200);
});

Deno.test("variété · second cas encore fautif → repli : l'élève invente son propre exemple", async () => {
  const { d } = deps(["Un garagiste change les plaquettes de frein d'une voiture : ingénierie automobile ou mécanique automobile ?"]);
  const j = await (await handle(req(), d)).json();
  assertEquals(j.question, fallbackQuestion("Ingénierie automobile"));
  assertEquals(j.case_check.fallback, true);
});

Deno.test("variété · cas déjà nouveau : aucun appel supplémentaire ; pratique guidée non contrôlée", async () => {
  const ok = { ...first, reply: explication, question: "Une équipe teste en soufflerie un prototype pas encore vendu : ingénierie automobile ou mécanique automobile ?" };
  let n = 0;
  const d: Deps = { limit: 50, origins: ["https://hmzr944.github.io"], getUser: async () => ({ id: "u" }), usedThisMonth: async () => 0, record: async () => {},
    callModel: async () => { n++; return { text: JSON.stringify(ok), stop: "end_turn", model: "m", inputTokens: 1, outputTokens: 1 }; } };
  const j = await (await handle(req(), d)).json();
  assertEquals([n, j.case_check.checked, j.case_check.retried], [1, true, false]);
  // indice demandé : reposer la même question est voulu, aucun contrôle
  const hintBody = { ...body, message: "", hint: true };
  const g = await (await handle(new Request("http://localhost/tutor", { method: "POST", headers: { authorization: "Bearer j", origin: "https://hmzr944.github.io", "content-type": "application/json" }, body: JSON.stringify(hintBody) }), { ...d, callModel: async () => ({ text: JSON.stringify({ ...first, step: "guided_practice" }), stop: "end_turn", model: "m", inputTokens: 1, outputTokens: 1 }) })).json();
  assertEquals(g.case_check.checked, false);
});

Deno.test("variété · pas de faux refus sur les relances réelles légitimes (évaluation du 10/12/2026)", () => {
  const legit = [
    "Reformule la définition de l’ingénierie automobile en incluant conception, développement, fabrication et la distinction avec la mécanique automobile.",
    "Peux‑tu reformuler la définition en incluant les activités principales (conception, développement, fabrication) et citer un exemple de composant étudié par l'ingénieur automobile ?",
    "Quel terme du cours désigne l’action de fabriquer les véhicules ?",
    "Quel est le rôle principal d'un ingénieur automobile pendant la phase de conception d'un véhicule ?",
  ];
  const expl = "Tu as bien identifié que l'ingénierie automobile repose sur des connaissances liées à l'automobile. La définition du cours précise que c'est la branche qui conçoit, développe et fabrique les véhicules. Il ne s'agit pas seulement d'un ensemble de connaissances, mais d'activités concrètes. Par exemple, un ingénieur travaille sur la conception du moteur, pendant la phase de conception.";
  for (const q of legit) assert(checkCase(q, [expl], course).ok, q);
});

import { joinCase } from "./variety.ts";
Deno.test("variété · mini-cas assemblé sans phrase répétée (sortie réelle v31, 10/12/2026)", () => {
  const q = joinCase("", "Mini‑cas : Un technicien remplace les plaquettes de frein d’une berline. Un technicien remplace les plaquettes de frein d’une berline : est‑ce de l’ingénierie automobile ou de la mécanique automobile ?");
  assertEquals(q, "Un technicien remplace les plaquettes de frein d’une berline : est‑ce de l’ingénierie automobile ou de la mécanique automobile ?");
  assertEquals(joinCase("Mini-cas : Une équipe teste un prototype en soufflerie.", "Ingénierie ou mécanique ?"), "Une équipe teste un prototype en soufflerie. Ingénierie ou mécanique ?");
  assertEquals(joinCase("", "Peux-tu reformuler ?"), "Peux-tu reformuler ?");
});
