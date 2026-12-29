// Orchestrateur pédagogique de Pousse : décide, AVANT l'appel au modèle, ce que le tuteur doit faire maintenant.
//
// Pourquoi côté serveur et déterministe : le modèle seul retombait toujours sur « poser une question » (il demandait
// avant d'enseigner, enchaînait les questions, ignorait « apprends-moi »). Ici, des règles simples et testées choisissent
// le geste pédagogique ; le modèle n'écrit que le contenu de ce geste.
//
// Cycle : ENSEIGNER → ILLUSTRER → ACCOMPAGNER → VÉRIFIER → CORRIGER → CONSOLIDER, appliqué avec souplesse.
// Idées reprises (aucun code copié) :
// - Célestin (eschnou/celestin, MIT) : le tuteur conduit une leçon guidée à partir du cours, ce n'est pas un chat.
// - OATutor (CAHLR, code MIT) : une réponse obtenue après un indice ne vaut pas une réponse autonome (pas de crédit plein).
// - DeepTutor (HKUDS, Apache-2.0) : un noyau pédagogique séparé des extensions, avec une trace de ce qui a été fait.

export type Move = "teach" | "explain" | "demonstrate" | "guided_practice" | "assess" | "correct" | "consolidate" | "review";
export type Intent = "teach_me" | "confused" | "give_answer" | "example" | "answer" | "start" | "hint";
export type Support = "autonome" | "indice" | "guide" | "reponse_donnee";
export type Quality = "aucune" | "juste" | "incomplete" | "trop_generale" | "mal_formulee" | "erreur_conceptuelle" | "hors_sujet";
export const MOVES: Move[] = ["teach", "explain", "demonstrate", "guided_practice", "assess", "correct", "consolidate", "review"];
export const QUALITIES: Quality[] = ["aucune", "juste", "incomplete", "trop_generale", "mal_formulee", "erreur_conceptuelle", "hors_sujet"];

export interface PTurn { role: "tutor" | "student"; text: string; move?: Move; hint_level?: number; quality?: Quality }
export interface PInput {
  mode: "socratique" | "enseigne" | "situation";
  history: PTurn[];
  message: string;
  hint: boolean;
  strict?: boolean; // évaluation stricte : la réponse n'est pas donnée sur demande
  learnerState?: string; // libellé de Mastery.STATES (Nouvelle, Fragile, En cours, Maîtrisée…)
}
export interface Plan {
  move: Move;
  allowed: Move[]; // gestes que le modèle peut déclarer avoir faits (vérifié après coup)
  intent: Intent;
  frustrated: boolean;
  support: Support; // aide reçue avant la réponse évaluée dans ce message
  question: "none" | "one"; // au plus une question, jamais plusieurs
  directive: string; // consigne précise envoyée au modèle
  why: string; // raison lisible (journal, tests)
}

const fold = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[’']/g, "'").replace(/\s+/g, " ").trim();

/* Intention exprimée par l'étudiant. L'ordre compte : « donne-moi la réponse » et « apprends-moi » priment sur
   une réponse au contenu ; « je ne comprends pas » prime sur une demande d'exemple. */
export function detectIntent(message: string): { intent: Intent; frustrated: boolean } {
  const m = fold(message || "");
  if (!m) return { intent: "start", frustrated: false };
  const frustrated = /\b(bah|bref|pff+|rah+|marre|ras le bol|m'enerve|enervant|laisse tomber|tu sers a rien|ca sert a rien|j'y arrive pas|j'arrive pas|c'est nul|je comprends rien|toujours des questions|arrete de me poser|encore une question)\b/.test(m)
    || /\bnon\s*\?\s*$/.test(m) || /[?!]{2,}/.test(m);
  if (/(donne|dis|file)[- ]?(moi|nous)? (la|ta) (bonne )?reponse|c'est quoi la (bonne )?reponse|quelle est la (bonne )?reponse|je donne ma langue|la solution stp|donne[- ]moi la solution/.test(m)) return { intent: "give_answer", frustrated };
  if (/(apprends?|apprend|enseigne|explique)[- ]?(moi|nous)\b|tu peux m'(apprendre|expliquer)|c'est quoi (exactement )?(un|une|le|la|les|l')?|qu'est[- ]ce que c'est|je (ne )?(sais|connais) (pas|rien)|jamais entendu|aucune idee|je debute|je decouvre/.test(m)) return { intent: "teach_me", frustrated };
  if (/je (ne )?(comprends?|pige|capte|saisis) (pas|rien|toujours pas)|j'ai (pas|rien) compris|pas compris|c'est (pas clair|flou|confus)|je suis perdu|trop complique|plus simple/.test(m)) return { intent: "confused", frustrated };
  if (/\bun (autre )?exemple\b|exemple concret|par exemple \?|illustre/.test(m)) return { intent: "example", frustrated };
  if (/^(un )?indice\b|un indice|une piste/.test(m)) return { intent: "hint", frustrated };
  return { intent: "answer", frustrated };
}

const TAUGHT: Move[] = ["teach", "explain", "demonstrate"];
const ASKING: Move[] = ["assess", "guided_practice"];
const NEW_STATES = /nouvelle|nouveau|decouv|jamais|^$/;
const STRONG_STATES = /maitris|acquise|solide|durable/;

/* Aide reçue avant la réponse en cours : on remonte jusqu'à la dernière question de vérification posée sans aide. */
export function supportBefore(history: PTurn[], hintNow: boolean): Support {
  let s: Support = hintNow ? "indice" : "autonome";
  for (let i = history.length - 1; i >= 0; i--) {
    const t = history[i];
    if (t.role !== "tutor") continue;
    if (t.move === "demonstrate") return "reponse_donnee";
    if ((t.hint_level || 0) > 0 && s === "autonome") s = "indice";
    else if (t.move === "guided_practice" && s === "autonome") s = "guide";
    if (t.move === "assess" || t.move === "consolidate" || t.move === "teach" || t.move === "explain") break;
  }
  return s;
}

/* Choix du geste. Règles, dans l'ordre :
   1. « Donne-moi la réponse » → démontrer (réponse + pourquoi), sauf évaluation stricte → pratique guidée.
   2. « Apprends-moi » → enseigner tout de suite (ou ré-expliquer autrement si c'est déjà fait).
   3. « Je ne comprends pas » → expliquer plus simplement ; à la 2e fois, démontrer pas à pas.
   4. « Un exemple » → expliquer par un nouvel exemple concret.
   5. Frustration (sans autre demande) → expliquer simplement, baisser la difficulté, pas de chaîne de questions.
   6. Début : notion nouvelle → enseigner d'abord ; notion déjà solide → une seule question de diagnostic léger.
   7. Réponse de l'étudiant → corriger ou consolider selon sa qualité ; mais après deux questions de suite sans
      réussite, on n'en pose pas une troisième : on ré-enseigne.
   8. Échange long sans progrès → consolider et proposer de s'arrêter (pas de répétition sans fin). */
export function decideMove(p: PInput): Plan {
  const { intent, frustrated } = detectIntent(p.message);
  const tutorTurns = p.history.filter((t) => t.role === "tutor");
  const moves = tutorTurns.map((t) => t.move).filter(Boolean) as Move[];
  const taught = moves.some((m) => TAUGHT.includes(m));
  const explainedTimes = moves.filter((m) => m === "explain").length;
  const state = fold(p.learnerState || "");
  const isNew = NEW_STATES.test(state) && !STRONG_STATES.test(state);
  /* Réponses ÉVALUÉES non justes à la suite (le champ quality d'un tour du tuteur juge la réponse qui le précède).
     Une question encore sans réponse ou un indice ne compte pas comme un échec (évaluation réelle, 10/12/2026 :
     « question + indice » déclenchait à tort une ré-explication). Une explication remet le compteur à zéro. */
  let streak = 0;
  for (let i = p.history.length - 1; i >= 0; i--) {
    const t = p.history[i];
    if (t.role !== "tutor") continue;
    if (t.quality === "juste" || t.move === "teach" || t.move === "explain" || t.move === "demonstrate") break;
    if (t.quality && t.quality !== "aucune") streak++;
  }
  const support = supportBefore(p.history, p.hint);
  const plan = (move: Move, allowed: Move[], question: Plan["question"], directive: string, why: string): Plan => ({ move, allowed, intent, frustrated, support, question, directive, why });
  const calm = frustrated ? " L'étudiant est agacé : ne lui reproche rien, ne pose pas de question ouverte, ton naturel et encourageant (une phrase au plus, pas de flatterie), baisse la difficulté." : "";

  if (intent === "give_answer") {
    if (p.strict) return plan("guided_practice", ["guided_practice"], "one", "Évaluation stricte : ne donne pas la réponse. Donne un indice précis qui fait avancer d'une étape, puis une seule question." + calm, "réponse demandée en évaluation stricte");
    return plan("demonstrate", ["demonstrate"], "one", "Donne directement la réponse attendue, puis explique POURQUOI en 2 ou 3 étapes courtes. Termine par une question de vérification très simple (reformuler ou appliquer à un mini-cas). Ne fais pas culpabiliser." + calm, "réponse demandée");
  }
  if (intent === "teach_me") {
    if (taught) return plan("explain", ["explain"], "one", "L'étudiant demande qu'on lui apprenne : arrête toute question de diagnostic. Ré-explique la notion AUTREMENT que la fois précédente (autre angle, autre exemple), en partant de zéro et de façon structurée. Une seule question simple à la fin." + calm, "« apprends-moi » après une première explication");
    return plan("teach", ["teach"], "one", "L'étudiant demande qu'on lui apprenne : arrête toute question de diagnostic et ENSEIGNE maintenant, de façon structurée (voir format Enseigner). Une seule question simple à la fin, pour vérifier." + calm, "« apprends-moi »");
  }
  if (intent === "confused") {
    if (explainedTimes >= 2) return plan("demonstrate", ["demonstrate"], "one", "L'étudiant ne comprend toujours pas après deux explications : montre un exemple résolu pas à pas (chaque étape et son pourquoi), avec des mots du quotidien. Une seule question très facile à la fin." + calm, "incompréhension répétée");
    return plan("explain", ["explain"], "one", "L'étudiant ne comprend pas : SIMPLIFIE. N'utilise PAS le format Enseigner en 5 temps ni de liste : 3 à 5 phrases courtes, 90 mots au plus, une seule idée centrale, une analogie du quotidien NOUVELLE (différente des exemples déjà donnés), aucun mot technique non expliqué. Une seule question très facile à la fin, sur ce que tu viens d'expliquer." + calm, "« je ne comprends pas »");
  }
  if (intent === "example") return plan("explain", ["explain"], "one", "Sans reprendre le format Enseigner : donne un NOUVEL exemple concret (quotidien ou professionnel) qui illustre la notion sans la déformer, relie-le explicitement à la définition. Une seule question courte à la fin." + calm, "exemple demandé");
  if (frustrated && intent === "answer") return plan(taught ? "explain" : "teach", [taught ? "explain" : "teach", "correct"], "one", "Change de méthode : reconnais en une phrase ce qui est juste dans le message s'il y en a, puis explique toi-même la notion simplement, sans nouvelle question ouverte. Termine par une question fermée ou très facile." + calm, "frustration");
  if (intent === "hint" || (p.hint && !p.message)) return plan("guided_practice", ["guided_practice"], "one", "Donne un indice progressif (hint_level 1, puis 2, puis 3 si déjà donnés) qui fait avancer d'une étape, explique pourquoi cette étape, puis repose la question en une phrase.", "indice demandé");

  if (intent === "start") {
    if (p.mode === "enseigne") {
      if (isNew) return plan("teach", ["teach"], "one", "Mode Enseigne-moi sur une notion nouvelle : enseigne d'abord l'essentiel (format Enseigner), puis invite l'étudiant à te la réexpliquer avec ses mots.", "début, notion nouvelle (Enseigne-moi)");
      return plan("assess", ["assess"], "one", "Mode Enseigne-moi : invite l'étudiant à expliquer la notion avec ses mots, comme à quelqu'un qui débute. Une seule consigne, courte.", "début, notion déjà vue (Enseigne-moi)");
    }
    if (p.mode === "situation") {
      if (isNew) return plan("teach", ["teach"], "one", "Notion nouvelle : enseigne d'abord l'essentiel en bref (format Enseigner), puis présente une situation concrète et simple où l'appliquer, et demande ce que l'étudiant ferait.", "début, notion nouvelle (situation)");
      return plan("assess", ["assess"], "one", "Présente une situation concrète et réaliste où la notion doit être appliquée (sans donner la réponse) et demande ce que l'étudiant ferait.", "début (situation)");
    }
    if (isNew || !STRONG_STATES.test(state)) return plan("teach", ["teach"], "one", "Notion nouvelle ou fragile : n'interroge pas d'abord. ENSEIGNE la notion (format Enseigner), puis termine par UNE question de vérification simple (reformuler ou reconnaître un exemple).", "début, enseigner avant de demander");
    return plan("assess", ["assess"], "one", "Notion déjà travaillée : pose UNE question courte de diagnostic léger (appliquer à un cas), sans cours préalable. Si la réponse montre un trou, tu enseigneras ensuite.", "début, notion déjà solide");
  }

  // Réponse de l'étudiant à une question
  if (streak >= 2) return plan("explain", ["explain", "correct"], "one", "Deux questions de suite n'ont pas abouti : n'en pose pas une troisième du même genre. Dis ce qui est juste dans la réponse, puis RÉ-EXPLIQUE la notion autrement, avec un exemple. Termine par une question plus facile que les précédentes." + calm, "deux questions sans réussite");
  if (tutorTurns.length >= 10) return plan("consolidate", ["consolidate", "correct"], "none", "L'échange est long : évalue la réponse, fais une synthèse en 3 points de ce qui est acquis et de ce qui reste à revoir, et propose de s'arrêter ici (révision programmée). Pas de nouvelle question.", "échange long : consolider");
  return plan("correct", ["correct", "consolidate", "guided_practice"], "one", "Évalue la réponse (answer_quality) puis réagis selon la qualité : juste → confirme brièvement pourquoi c'est juste et passe à une vérification d'un AUTRE type (application, transfert, repérer une erreur) ou consolide (step = consolidate) ; incomplète / trop générale / mal formulée → dis précisément ce qui est juste, ce qui manque, donne la formulation correcte avec un exemple, puis une nouvelle tentative ciblée ; erreur conceptuelle → commence par ce qui est juste ou par reformuler son idée (jamais « Tu confonds » ni « C'est faux »), explique la vraie différence entre les deux idées avec un exemple, puis la nouvelle tentative est un MINI-CAS À CLASSER OU RÉSOUDRE (ex. « Un technicien change les plaquettes d'une voiture : est-ce X ou Y ? »), jamais « reformule » ni « explique à nouveau »." + calm, "réponse à évaluer");
}

/* Garde-fous appliqués à la sortie du modèle. */
export function guard(out: { step?: unknown; quality?: unknown; misconception?: unknown; reply?: unknown; question?: unknown }, plan: Plan) {
  const step: Move = plan.allowed.includes(out.step as Move) ? (out.step as Move) : plan.move;
  let quality: Quality = QUALITIES.includes(out.quality as Quality) ? (out.quality as Quality) : "aucune";
  // Une demande (« apprends-moi », « je ne comprends pas »…) n'est pas une réponse : on ne la note pas.
  if (plan.intent !== "answer" && plan.intent !== "hint") quality = "aucune";
  // Une confusion n'est nommée que pour une vraie erreur conceptuelle (jamais pour une réponse vague ou incomplète).
  const misconception = quality === "erreur_conceptuelle" ? String(out.misconception || "").trim().slice(0, 120) : "";
  // Au plus une question : on garde la première phrase interrogative du champ question.
  let question = plan.question === "none" ? "" : String(out.question || "").trim();
  const qm = question.indexOf("?");
  if (qm >= 0) question = question.slice(0, qm + 1);
  question = question.slice(0, 300);
  /* Ouverture sèche interdite (évaluation réelle : le modèle commençait encore par « Tu confonds X avec Y. ») :
     on la remplace par une formulation qui nomme la différence sans juger la personne. */
  let reply0 = String(out.reply || "").trim();
  const conf = reply0.match(/^(?:non,?\s*)?tu confonds\s+(.+?)\s+(?:avec|et)\s+(.+?)\s*[.!]\s*/i);
  if (conf) reply0 = `Attention, ${conf[1]} et ${conf[2]} sont deux choses différentes. ${reply0.slice(conf[0].length)}`;
  else reply0 = reply0.replace(/^(?:non,?\s*)?(?:c'est faux|tu te trompes|tu confonds)\s*[.!:,]?\s*/i, "");
  // Pas de question dans le corps quand une question est déjà posée à part : on retire la dernière phrase interrogative en trop.
  let reply = reply0;
  if (question && /\?\s*$/.test(reply)) reply = reply.replace(/[^.!?\n]*\?\s*$/, "").trim() || reply;
  return { step, quality, misconception, question, reply };
}

export const VERDICT_OF: Record<Quality, "juste" | "partiel" | "faux" | "sans_reponse"> = {
  aucune: "sans_reponse", juste: "juste", incomplete: "partiel", trop_generale: "partiel", mal_formulee: "partiel", erreur_conceptuelle: "faux", hors_sujet: "faux",
};
