// Tests de comportement du moteur pédagogique (scénarios 1 à 8 de la refonte), sans IA : on vérifie les DÉCISIONS
// (geste choisi, consigne envoyée au modèle, garde-fous appliqués à sa sortie), pas des mots.
import { assert, assertEquals } from "jsr:@std/assert@1";
import { buildPrompt, type Deps, handle, validate } from "./handler.ts";
import { decideMove, detectIntent, guard, type PTurn, supportBefore } from "./pedagogy.ts";

const passages = [
  { page: 2, text: "L'ingénierie automobile est la branche de l'ingénierie qui conçoit, développe et fabrique les véhicules : moteur, châssis, transmission, électronique embarquée." },
  { page: 2, text: "Elle se distingue de la mécanique automobile, qui entretient et répare les véhicules existants." },
];
const notion = { title: "Ingénierie automobile", course: "Introduction à l'automobile" };
const base = (o: Record<string, unknown> = {}) => ({ mode: "socratique", notion, passages, learner: { state: "Nouvelle" }, ...o });
const req = (b: unknown) => new Request("http://localhost/tutor", { method: "POST", headers: { authorization: "Bearer jeton-valide", origin: "https://hmzr944.github.io", "content-type": "application/json" }, body: JSON.stringify(b) });
function deps(modelOut: Record<string, unknown>, seen: { user?: string } = {}): Deps {
  return {
    limit: 50, origins: ["https://hmzr944.github.io"],
    getUser: async () => ({ id: "u1" }), usedThisMonth: async () => 0, record: async () => {},
    callModel: async (p) => {
      seen.user = p.user;
      return { text: JSON.stringify({ step: "correct", quality: "aucune", reply: "…", question: "", misconception: "", hint_level: 0, citations: [], beyond_course: "", course_gap: false, correct_points: [], missing: [], done: false, next_activity: "continuer", ...modelOut }), stop: "end_turn", model: "m", inputTokens: 1, outputTokens: 1 };
    },
  };
}
const prompt = (b: Record<string, unknown>) => { const v = validate(b); assert(v.ok); return buildPrompt((v as { req: Parameters<typeof buildPrompt>[0] }).req); };

// 1. Débutant : on enseigne avant de demander
Deno.test("1 · notion nouvelle : le premier message enseigne, il n'interroge pas", () => {
  const p = decideMove({ mode: "socratique", history: [], message: "", hint: false, learnerState: "Nouvelle" });
  assertEquals(p.move, "teach");
  assertEquals(p.question, "one");
  const txt = prompt(base());
  assert(txt.includes("step = teach") && txt.includes("ENSEIGNE"), "la consigne envoyée au modèle est d'enseigner");
  assert(!txt.includes("première question ouverte"), "l'ancienne consigne « commence par une question » a disparu");
  // Enseigne-moi et mise en situation : même règle pour une notion nouvelle
  assertEquals(decideMove({ mode: "enseigne", history: [], message: "", hint: false, learnerState: "Nouvelle" }).move, "teach");
  assertEquals(decideMove({ mode: "situation", history: [], message: "", hint: false, learnerState: "Nouvelle" }).move, "teach");
  // notion déjà maîtrisée : un diagnostic léger (une seule question) suffit
  assertEquals(decideMove({ mode: "socratique", history: [], message: "", hint: false, learnerState: "Maîtrisée" }).move, "assess");
});

// 2. Réponse partielle reconnue comme telle, pas comme une confusion
Deno.test("2 · réponse trop générale : « partiel », aucune confusion, notion non fragilisée", async () => {
  const history: PTurn[] = [{ role: "tutor", text: "…", move: "teach" }, { role: "tutor", text: "Avec tes mots, c'est quoi ?", move: "assess" }];
  const answer = "Pour moi c'est tout ce qui regroupe les connaissances liées à l'automobile";
  assertEquals(detectIntent(answer).intent, "answer");
  // même si le modèle remplit « misconception » à tort, le garde-fou l'efface pour une réponse trop générale
  const r = await handle(req(base({ history, message: answer })), deps({ quality: "trop_generale", misconception: "confond ingénierie et automobile" }));
  const j = await r.json();
  assertEquals(j.quality, "trop_generale");
  assertEquals(j.verdict, "partiel");
  assertEquals(j.misconception, "", "une réponse vague n'est pas une erreur conceptuelle");
  // la consigne distingue les cas
  assert(prompt(base({ history, message: answer })).includes("trop générale"));
});

// 3. Frustration + « apprends-moi » : changement de méthode immédiat
Deno.test("3 · « Bah apprends-moi non ? » : plus de diagnostic, on enseigne tout de suite, ton apaisé", async () => {
  const history: PTurn[] = [
    { role: "tutor", text: "Qu'est-ce que l'ingénierie automobile selon toi ?", move: "assess" },
    { role: "student", text: "Pour moi c'est tout ce qui regroupe les connaissances liées à l'automobile" },
    { role: "tutor", text: "Que veux-tu dire par connaissances ?", move: "assess", quality: "trop_generale" },
  ];
  const i = detectIntent("Bah apprends-moi non ?");
  assertEquals(i.intent, "teach_me");
  assertEquals(i.frustrated, true);
  const p = decideMove({ mode: "socratique", history, message: "Bah apprends-moi non ?", hint: false, learnerState: "Fragile" });
  assertEquals(p.move, "teach");
  assert(p.directive.includes("arrête toute question de diagnostic"));
  assert(p.directive.includes("agacé"));
  const seen: { user?: string } = {};
  const j = await (await handle(req(base({ history, message: "Bah apprends-moi non ?" })), deps({ step: "assess", quality: "faux_inexistant" }, seen))).json();
  assertEquals(j.step, "teach", "le modèle ne peut pas revenir à une question de diagnostic");
  assertEquals(j.quality, "aucune", "une demande n'est pas notée");
  assertEquals(j.verdict, "sans_reponse");
  assert(seen.user!.includes("step = teach"));
});

// 4. « Je ne comprends pas » : simplifier, nouvel exemple ; puis exemple résolu si ça persiste
Deno.test("4 · « je ne comprends pas » : simplifier avec un nouvel exemple, puis démontrer pas à pas", () => {
  const p1 = decideMove({ mode: "socratique", history: [{ role: "tutor", text: "…", move: "teach" }], message: "je comprends pas", hint: false });
  assertEquals(p1.move, "explain");
  assert(p1.directive.includes("NOUVELLE") && p1.directive.includes("analogie"));
  const twice: PTurn[] = [{ role: "tutor", text: "…", move: "teach" }, { role: "tutor", text: "…", move: "explain" }, { role: "tutor", text: "…", move: "explain" }];
  assertEquals(decideMove({ mode: "socratique", history: twice, message: "j'ai toujours pas compris", hint: false }).move, "demonstrate");
});

// 5. Erreur conceptuelle : nommée ET expliquée
Deno.test("5 · erreur conceptuelle : confusion nommée, consigne d'expliquer la vraie différence, notée « faux »", async () => {
  const history: PTurn[] = [{ role: "tutor", text: "…", move: "teach" }, { role: "tutor", text: "Quelle différence avec la mécanique ?", move: "assess" }];
  const msg = "C'est pareil que réparer les voitures au garage";
  const p = decideMove({ mode: "socratique", history, message: msg, hint: false });
  assertEquals(p.move, "correct");
  assert(p.directive.includes("explique la vraie différence"));
  const j = await (await handle(req(base({ history, message: msg })), deps({ quality: "erreur_conceptuelle", misconception: "confond ingénierie et mécanique (réparation)" }))).json();
  assertEquals(j.verdict, "faux");
  assertEquals(j.misconception, "confond ingénierie et mécanique (réparation)");
});

// 6. Juste avec aide ≠ juste en autonomie
Deno.test("6 · réponse juste après indice ou démonstration : aide signalée, jamais « terminé »", async () => {
  assertEquals(supportBefore([{ role: "tutor", text: "q", move: "assess" }], false), "autonome");
  assertEquals(supportBefore([{ role: "tutor", text: "q", move: "assess" }, { role: "tutor", text: "piste", move: "guided_practice", hint_level: 1 }], false), "indice");
  assertEquals(supportBefore([{ role: "tutor", text: "q", move: "assess" }, { role: "tutor", text: "voici la réponse", move: "demonstrate" }], false), "reponse_donnee");
  const aided: PTurn[] = [{ role: "tutor", text: "q", move: "assess" }, { role: "student", text: "?" }, { role: "tutor", text: "piste", move: "guided_practice", hint_level: 2 }];
  const j = await (await handle(req(base({ history: aided, message: "Elle conçoit les véhicules" })), deps({ quality: "juste", done: true, next_activity: "terminer" }))).json();
  assertEquals(j.verdict, "juste");
  assertEquals(j.support, "indice");
  assertEquals(j.done, false, "pas de « terminé » sur une réussite aidée");
  assertEquals(j.next_activity, "continuer");
  assert(prompt(base({ history: aided, message: "Elle conçoit les véhicules" })).includes("pas encore une réussite autonome"));
  // la même réponse, sans aide, peut terminer
  const auto: PTurn[] = [{ role: "tutor", text: "q", move: "assess" }];
  const k = await (await handle(req(base({ history: auto, message: "Elle conçoit les véhicules" })), deps({ quality: "juste", done: true }))).json();
  assertEquals([k.support, k.done], ["autonome", true]);
  // « donne-moi la réponse » : réponse + explication, sauf évaluation stricte
  assertEquals(decideMove({ mode: "socratique", history: auto, message: "donne-moi la réponse", hint: false }).move, "demonstrate");
  assertEquals(decideMove({ mode: "socratique", history: auto, message: "donne-moi la réponse", hint: false, strict: true }).move, "guided_practice");
});

// 7. Fidélité au cours
Deno.test("7 · fidélité : complément extérieur signalé, absence dans le cours dite, citation vérifiée et unique", async () => {
  const txt = prompt(base());
  assert(txt.includes("[P1] (page 2)"));
  const j = await (await handle(req(base({ message: "apprends-moi" })), deps({
    step: "teach", beyond_course: "analogie avec l'architecte d'une maison", course_gap: false,
    citations: [{ passage: 1, quote: "conçoit, développe et fabrique les véhicules" }, { passage: 2, quote: "qui entretient et répare les véhicules existants" }, { passage: 1, quote: "phrase absente du cours" }],
  }))).json();
  assertEquals(j.beyond_course, "analogie avec l'architecte d'une maison");
  assertEquals(j.citations.length, 1, "une seule citation courte affichée");
  assertEquals(j.citations_dropped, 1, "la citation inventée est retirée");
  const g = await (await handle(req(base({ message: "c'est quoi la norme ISO 26262 ?" })), deps({ course_gap: true }))).json();
  assertEquals(g.course_gap, true);
  assertEquals(g.verdict, "hors_cours");
});

// 8. Progression logique, pas de chaîne de questions ni de répétition sans fin
Deno.test("8 · progression : pas de 3e question après deux échecs, consolidation d'un échange long, une seule question", () => {
  const two: PTurn[] = [
    { role: "tutor", text: "…", move: "teach" },
    { role: "tutor", text: "q1", move: "assess", quality: "incomplete" },
    { role: "tutor", text: "q2", move: "guided_practice", quality: "mal_formulee" },
  ];
  const p = decideMove({ mode: "socratique", history: two, message: "les voitures", hint: false });
  assertEquals(p.move, "explain");
  const long: PTurn[] = Array.from({ length: 10 }, () => ({ role: "tutor" as const, text: "…", move: "correct" as const, quality: "juste" as const }));
  const c = decideMove({ mode: "socratique", history: long, message: "ok", hint: false });
  assertEquals([c.move, c.question], ["consolidate", "none"]);
  // garde-fou : au plus une question, et pas de doublon dans le corps
  const g = guard({ step: "teach", quality: "aucune", reply: "Voici l'idée. Tu vois ?", question: "Peux-tu reformuler ? Et donner un exemple ?" }, decideMove({ mode: "socratique", history: [], message: "", hint: false }));
  assertEquals(g.question, "Peux-tu reformuler ?");
  assertEquals(g.reply, "Voici l'idée.");
});

Deno.test("compatibilité : une interface ancienne (sans ui: 2) reçoit la question à la fin du texte", async () => {
  const out = { step: "teach", reply: "L'idée.", question: "Peux-tu reformuler ?" };
  const old = await (await handle(req(base()), deps(out))).json();
  assert(old.reply.endsWith("Peux-tu reformuler ?"));
  const neu = await (await handle(req(base({ ui: 2 })), deps(out))).json();
  assertEquals([neu.reply, neu.question], ["L'idée.", "Peux-tu reformuler ?"]);
});

// Défauts trouvés par l'évaluation sur le vrai modèle (10/12/2026)
import { plainText } from "./handler.ts";
Deno.test("réel · texte brut : markdown, émojis numérotés et barres obliques retirés", () => {
  const raw = "1️⃣ L’idée.\\\n2️⃣ **Définition** : branche qui *conçoit*.\\\n   - Conception,\\\n• Essais 🚗";
  const t = plainText(raw);
  assert(!/[*\\]|️⃣|🚗/.test(t), t);
  assert(t.startsWith("1. L’idée.") && t.includes("2. Définition : branche qui conçoit.") && t.includes("- Essais"), t);
});
Deno.test("réel · une question sans réponse suivie d'un indice n'est pas un double échec : la réponse est évaluée", () => {
  const h: PTurn[] = [{ role: "tutor", text: "Que fait l'ingénieur ?", move: "assess" }, { role: "student", text: "Je sais pas trop" }, { role: "tutor", text: "Pense à « conçoit ».", move: "guided_practice", hint_level: 2 }];
  const p = decideMove({ mode: "socratique", history: h, message: "Il conçoit, développe et fabrique les véhicules", hint: false });
  assertEquals([p.move, p.support], ["correct", "indice"]);
});
Deno.test("réel · « je ne comprends pas » : la consigne interdit de ressortir le gabarit en 5 temps", () => {
  const p = decideMove({ mode: "socratique", history: [{ role: "tutor", text: "…", move: "teach" }], message: "je comprends pas", hint: false });
  assert(p.directive.includes("90 mots") && p.directive.includes("PAS le format Enseigner"));
});
Deno.test("réel · « Tu confonds X avec Y. » réécrit ; liste en ligne remise à la ligne", () => {
  const plan = decideMove({ mode: "socratique", history: [{ role: "tutor", text: "q", move: "assess" }], message: "c'est réparer", hint: false });
  const g = guard({ step: "correct", quality: "erreur_conceptuelle", misconception: "m", reply: "Tu confonds l’ingénierie automobile avec la mécanique automobile. L’ingénierie conçoit.", question: "q ?" }, plan);
  assertEquals(g.reply, "Attention, l’ingénierie automobile et la mécanique automobile sont deux choses différentes. L’ingénierie conçoit.");
  assert(plan.directive.includes("MINI-CAS"));
  assertEquals(plainText("Trois axes : - Conception, - Développement."), "Trois axes :\n- Conception,\n- Développement.");
});
