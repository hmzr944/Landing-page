// Tuteur Arbor : logique pure (aucun accès réseau ici, tout passe par `deps`), testable sans serveur.
//
// Règles :
// - Le tuteur ne s'appuie que sur les passages du cours envoyés avec la question. Il ne corrige jamais
//   sans source ; si le cours ne couvre pas la question, il le dit.
// - Chaque citation renvoyée est vérifiée : son extrait doit se trouver mot pour mot dans le passage cité.
//   Une citation inventée est retirée avant d'arriver à l'étudiant.
// - Quota mensuel vérifié AVANT l'appel ; jetons et coût enregistrés APRÈS, refus compris.
// - Aucun contenu (passages, réponses) n'est stocké côté serveur.

import { cleanGen, GEN_TASKS, type GenTask, genPrompt, validateGen } from "./generate.ts";
import { needsModel, ORG_TASKS, type OrgDb, OrgError, type OrgTask, orgTask } from "./org.ts";
import { DECOUVERTE_TASKS, DecouverteError, type DecouverteTask, decouverteTask } from "./decouverte.ts";
import { LEARN_TASKS, LearnError, type LearnTask, learnTask } from "./learning.ts";
import { integrityOf, type StoredDoc, verifyPassages } from "./pdftext.ts";
import { checkCase, fallbackQuestion, splitCase } from "./variety.ts";
import { decideMove, guard, MOVES, type Move, type Plan as PedPlan, QUALITIES, type Quality, VERDICT_OF } from "./pedagogy.ts";

export type Mode = "socratique" | "enseigne" | "situation";
export type Kind = "dialogue" | "generation" | "org";
export interface Passage { page?: number; text: string }
export interface Turn { role: "tutor" | "student"; text: string; move?: Move; hint_level?: number; quality?: Quality }
export interface TutorRequest {
  mode: Mode;
  notion: { title: string; course?: string };
  passages: Passage[];
  history?: Turn[];
  message?: string;
  hint?: boolean;
  strict?: boolean; // évaluation stricte : la réponse n'est pas donnée sur demande
  ui?: number; // 2 : l'interface affiche la question à part ; sinon (ancienne version en cache) elle est remise à la fin du texte
  learner?: { state?: string; misconceptions?: string[]; prerequisites?: string[] };
}
export interface ModelResult {
  text: string; // JSON produit par le modèle
  stop: string; // stop_reason
  model: string;
  inputTokens: number;
  outputTokens: number;
}
export interface Deps {
  // Extraction Business : version du document (organisation, chemin) et texte de ses pages relu sur le serveur
  docVersion?(id: string): Promise<{ id: string; org_id: string; storage_path: string; checksum?: string | null } | null>;
  // fichier stocké relu par le serveur : texte page par page et empreinte SHA-256 (migration 009)
  docFile?(storagePath: string): Promise<StoredDoc>;
  markIntegrity?(versionId: string, integrity: "conforme" | "divergent", sha256: string, orgId: string, userId: string, declared: string | null): Promise<void>;
  getUser(jwt: string): Promise<{ id: string } | null>;
  usedThisMonth(userId: string, month: string, kind: Kind): Promise<number>;
  record(e: { userId: string; month: string; mode: Mode | GenTask | "competences" | "diagnostic" | "mystere" | "relations" | "scenario" | "comparer"; model: string; inputTokens: number; outputTokens: number; costUsd: number; refused: boolean }): Promise<void>;
  callModel(p: { system: string; user: string; schema: Record<string, unknown>; effort: "low" | "medium"; maxTokens?: number }): Promise<ModelResult>;
  limit: number; // échanges de dialogue par mois
  genLimit?: number; // générations de contenu par mois (enrichir un PDF, rédiger un cours)
  orgLimit?: number; // appels de l'espace professionnel par mois (diagnostic, Client Mystère, compétences)
  db?: OrgDb; // accès à la base (clé serveur) pour l'espace professionnel
  origins: string[];
  // suppression du compte (docs/audit-maturite.md D-01) : « owner » si la personne est seule propriétaire d'une organisation
  deleteAccount?(userId: string): Promise<"ok" | "owner" | "error">;
  // B-02 : offre de la personne (table entitlements, migration 017) et quotas de l'offre « plus ».
  // Sans planOf ou sans plusLimits, tout le monde a les quotas gratuits (comportement d'avant).
  planOf?(userId: string): Promise<Plan>;
  plusLimits?: Partial<Limits>;
  price?: { input: number; output: number }; // dollars par million de jetons ; 0 avec une offre gratuite
  now?: () => Date;
}

export type Plan = "free" | "plus";
export interface Limits { limit: number; genLimit: number; orgLimit: number }
/* Quotas mensuels appliqués à une personne selon son offre. Une limite « plus » absente ou invalide retombe sur la limite
   gratuite (jamais en dessous) : une erreur de configuration ne peut pas réduire ce qu'une personne avait déjà. */
/* Échec de l'appel au modèle : la cause exacte part dans les journaux de la fonction (modèle et code HTTP, jamais la clé),
   et une clé refusée est dite comme telle : ce n'est pas une panne passagère, réessayer ne sert à rien. */
function modelFailure(e: unknown, generic: string, kind: string, json: (s: number, d: unknown) => Response): Response {
  const err = e as Error, detail = String(err?.message || e).slice(0, 200);
  if (err?.name === "Busy") { console.warn(`modèle saturé (${kind})`, detail); return json(503, { error: "occupe" }); }
  console.error(`échec du modèle (${kind})`, detail);
  if (err?.name === "KeyRejected") return json(502, { error: "cle_ia_refusee", detail });
  return json(502, { error: generic, detail });
}

export function limitsFor(deps: Pick<Deps, "limit" | "genLimit" | "orgLimit" | "plusLimits">, plan: Plan): Limits & { plan: Plan } {
  const free = { limit: deps.limit, genLimit: deps.genLimit ?? 150, orgLimit: deps.orgLimit ?? 400 };
  if (plan !== "plus" || !deps.plusLimits) return { ...free, plan: "free" };
  const pick = (k: keyof Limits) => { const v = Number(deps.plusLimits?.[k]); return Number.isFinite(v) && v > free[k] ? Math.floor(v) : free[k]; };
  return { limit: pick("limit"), genLimit: pick("genLimit"), orgLimit: pick("orgLimit"), plan: "plus" };
}

// Coût par défaut : nul (modèles open source sur une offre gratuite). Réglable par deps.price si on passe à une offre payante.
export const PRICE = { input: 0, output: 0 };

export const SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["step", "quality", "reply", "question", "misconception", "hint_level", "citations", "beyond_course", "course_gap", "correct_points", "missing", "done", "next_activity"],
  properties: {
    step: { type: "string", enum: MOVES, description: "Geste pédagogique réellement fait dans ce message (celui demandé par la consigne)." },
    quality: { type: "string", enum: QUALITIES, description: "Qualité de la DERNIÈRE réponse de l'étudiant ; « aucune » s'il n'a pas répondu à une question (demande, début)." },
    reply: { type: "string", description: "Message à l'étudiant, en français, tutoiement. Paragraphes courts. Sans la question finale." },
    question: { type: "string", description: "UNE seule question (ou consigne) à la fin, courte. Vide si aucune." },
    misconception: { type: "string", description: "Seulement si quality = erreur_conceptuelle : la confusion en quelques mots. Sinon vide." },
    hint_level: { type: "integer", description: "0 si aucun indice, puis 1, 2, 3 de plus en plus précis." },
    citations: {
      type: "array",
      description: "Au plus UNE citation courte, quand elle aide l'étudiant.",
      items: {
        type: "object", additionalProperties: false, required: ["passage", "quote"],
        properties: { passage: { type: "integer", description: "Numéro du passage, à partir de 1." }, quote: { type: "string", description: "Extrait court (une phrase) copié mot pour mot dans ce passage." } },
      },
    },
    beyond_course: { type: "string", description: "Si tu as ajouté une explication ou un exemple qui ne vient PAS du cours : dis lequel en quelques mots. Sinon vide." },
    course_gap: { type: "boolean", description: "Vrai si le cours ne contient pas l'information demandée." },
    correct_points: { type: "array", items: { type: "string" } },
    missing: { type: "array", items: { type: "string" } },
    done: { type: "boolean", description: "Vrai quand l'étudiant a montré seul (sans indice) qu'il a compris, par au moins deux vérifications de types différents." },
    next_activity: { type: "string", enum: ["continuer", "relire_passage", "revoir_prerequis", "terminer"] },
  },
} as const;

const SYSTEM = `Tu es Pousse, le tuteur d'Arbor. Ton but : que l'étudiant COMPRENNE une notion de SON cours. Tu es un professeur qui enseigne, pas un examinateur qui pose des questions.

Méthode (appliquée avec souplesse) : ENSEIGNER → ILLUSTRER → ACCOMPAGNER → VÉRIFIER → CORRIGER → CONSOLIDER.
À chaque message, une consigne « Geste à faire maintenant » te dit quoi faire : suis-la, et mets ce geste dans "step".

Format Enseigner / Expliquer (130 mots au plus, jamais un gros bloc) :
1. L'idée en une phrase simple.
2. La définition essentielle (celle du cours), courte.
3. Décomposition en 2 ou 3 éléments, une ligne chacun.
4. Un exemple concret, puis le lien avec la vie réelle ou le métier.
5. Les mots techniques à retenir, définis.
Une analogie est bienvenue si elle ne déforme pas la notion.

Fidélité au cours :
- Le contenu du cours vient des passages [P1], [P2]… N'attribue jamais au cours ce qui n'y est pas.
- Tu peux ajouter une explication ou un exemple extérieur pour aider à comprendre, mais signale-le dans le texte (« en dehors de ton cours, … ») et dans "beyond_course".
- Si le cours ne contient pas l'information, dis-le simplement et mets course_gap = true.
- Au plus une citation courte, seulement si elle aide ; "quote" est copié mot pour mot.

Évaluer une réponse ("quality") sans confondre :
- juste : l'idée est correcte, même formulée simplement.
- incomplete : juste mais il manque un élément important.
- trop_generale : pas fausse, mais trop vague pour être la notion (ex. « tout ce qui concerne X »).
- mal_formulee : l'idée est là, les mots sont imprécis.
- erreur_conceptuelle : l'étudiant confond deux idées ou affirme quelque chose de faux. Seulement là, remplis "misconception".
- hors_sujet ; aucune (pas de réponse à évaluer : une demande, un début).
Une réponse partielle n'est jamais « fausse ». Ne dis jamais « tu confonds » sans expliquer la vraie différence.

Corriger : d'abord ce qui est juste (ou reformule l'idée de l'étudiant), puis ce qui manque ou ne va pas, l'explication correcte avec un exemple, puis une nouvelle tentative. Ne commence jamais par « Tu confonds » ni « C'est faux » : nomme la différence entre les deux idées. La nouvelle tentative est une APPLICATION à un mini-cas (pas « explique-moi à nouveau ce que je viens de dire »). Sans humilier, sans flatter.
Vérifier : varie les types (reformuler, donner un exemple, appliquer, repérer une erreur, raisonner, transférer à un cas nouveau), pas seulement « donne la définition ».
Questions : au plus UNE, dans "question", et seulement sur ce qui vient d'être enseigné ou expliqué dans l'échange. Un mini-cas de vérification se met en entier dans "question" et se situe dans un contexte NOUVEAU : ne reprends ni les personnages, ni les objets, ni la situation des exemples déjà donnés (sinon l'élève reconnaît l'exemple au lieu d'appliquer la notion). Jamais de question dans "reply". N'enchaîne pas les questions sans avoir enseigné.
Indices : hint_level 1 (piste), 2 (piste précise), 3 (presque la réponse) ; explique pourquoi chaque étape.
Réponds en français, en tutoyant, naturellement, sans infantiliser.
Texte brut uniquement : pas de markdown (pas d'astérisques, pas de dièses), pas d'émojis, pas de barre oblique en fin de ligne. Une idée par paragraphe ; sépare les paragraphes par un saut de ligne ; une liste s'écrit avec des tirets « - » en début de ligne.

done = true seulement quand l'étudiant a réussi seul au moins deux vérifications de types différents ; alors step = consolidate, next_activity = "terminer".
next_activity : "revoir_prerequis" si l'erreur vient d'une notion préalable listée, "relire_passage" si un passage précis l'aidera, sinon "continuer" ou "terminer".`;

const clip = (s: unknown, n: number) => String(s ?? "").slice(0, n);
const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[«»"“”’']/g, "'").replace(/\s+/g, " ").trim();

export function validate(body: unknown): { ok: true; req: TutorRequest } | { ok: false; error: string } {
  const b = body as Partial<TutorRequest> | null;
  if (!b || typeof b !== "object") return { ok: false, error: "corps invalide" };
  if (b.mode !== "socratique" && b.mode !== "enseigne" && b.mode !== "situation") return { ok: false, error: "mode invalide" };
  if (!b.notion || typeof b.notion.title !== "string" || !b.notion.title.trim()) return { ok: false, error: "notion manquante" };
  if (!Array.isArray(b.passages) || !b.passages.length) return { ok: false, error: "aucun passage du cours : le tuteur ne répond qu'à partir du cours" };
  const passages = b.passages.slice(0, 8).map((p) => ({ page: Number.isInteger(p?.page) ? p.page : undefined, text: clip(p?.text, 2500) })).filter((p) => p.text.trim().length >= 20);
  if (!passages.length) return { ok: false, error: "passages trop courts" };
  let total = 0;
  const kept = passages.filter((p) => (total += p.text.length) <= 12000);
  const history = (Array.isArray(b.history) ? b.history : []).slice(-12).map((t) => {
    const role = t?.role === "student" ? "student" : "tutor";
    const out: Turn = { role, text: clip(t?.text, 1500) };
    if (role === "tutor" && MOVES.includes(t?.move as Move)) out.move = t!.move;
    if (role === "tutor" && Number.isInteger(t?.hint_level)) out.hint_level = Math.max(0, Math.min(3, Number(t!.hint_level)));
    if (role === "tutor" && QUALITIES.includes(t?.quality as Quality)) out.quality = t!.quality;
    return out;
  });
  return {
    ok: true,
    req: {
      mode: b.mode,
      notion: { title: clip(b.notion.title, 200), course: clip(b.notion.course, 200) },
      passages: kept,
      history,
      message: clip(b.message, 2000),
      hint: !!b.hint,
      strict: !!b.strict,
      ui: b.ui === 2 ? 2 : 1,
      learner: {
        state: clip(b.learner?.state, 40),
        misconceptions: (b.learner?.misconceptions || []).slice(0, 5).map((m) => clip(m, 120)),
        prerequisites: (b.learner?.prerequisites || []).slice(0, 5).map((m) => clip(m, 120)),
      },
    },
  };
}

export function planFor(r: TutorRequest): PedPlan {
  return decideMove({ mode: r.mode, history: r.history || [], message: r.message || "", hint: !!r.hint, strict: !!r.strict, learnerState: r.learner?.state });
}

export function buildPrompt(r: TutorRequest, plan: PedPlan = planFor(r)): string {
  const lines: string[] = [];
  lines.push(`Mode : ${r.mode === "socratique" ? "dialogue guidé" : r.mode === "situation" ? "mise en situation" : "Enseigne-moi (l'étudiant réexplique la notion)"}`);
  if (r.mode === "situation") lines.push("Mise en situation : la notion s'applique à un cas concret et réaliste (un problème à résoudre, une décision à prendre). Évalue la réponse d'après les passages. Si la situation évolue, décris la conséquence du choix.");
  lines.push(`Cours : ${r.notion.course || "(sans titre)"} · Notion : ${r.notion.title}`);
  if (r.learner?.state) lines.push(`État estimé de la notion : ${r.learner.state}`);
  if (r.learner?.misconceptions?.length) lines.push(`Confusions déjà repérées : ${r.learner.misconceptions.join(" ; ")}`);
  if (r.learner?.prerequisites?.length) lines.push(`Notions préalables : ${r.learner.prerequisites.join(" ; ")}`);
  lines.push("", "Passages du cours :");
  r.passages.forEach((p, i) => lines.push(`[P${i + 1}]${p.page ? ` (page ${p.page})` : ""} ${p.text}`));
  if (r.history?.length) {
    lines.push("", "Échange jusqu'ici :");
    r.history.forEach((t) => lines.push(`${t.role === "student" ? "Étudiant" : `Pousse${t.move ? ` [${t.move}]` : ""}`} : ${t.text}`));
  }
  lines.push("");
  if (r.message) lines.push(`${r.mode === "enseigne" ? "Message de l'étudiant (son explication ou sa demande)" : "Message de l'étudiant"} : ${r.message}`);
  if (r.hint) lines.push("L'étudiant demande un indice.");
  lines.push("", `Geste à faire maintenant (step = ${plan.move}) : ${plan.directive}`);
  if (plan.question === "none") lines.push("Ne pose aucune question (question = \"\").");
  if (plan.support !== "autonome") lines.push(`Aide déjà reçue sur cette question : ${plan.support}. Une réponse juste ici n'est pas encore une réussite autonome : propose ensuite une vérification sans aide.`);
  return lines.join("\n");
}

/* Texte brut affichable : l'interface échappe le HTML et n'interprète pas le markdown. Le modèle réel renvoyait
   « **Définition** », des émojis « 1️⃣ » et des « \\ » en fin de ligne (évaluation du 10/12/2026). */
export function plainText(s: string): string {
  return String(s || "")
    .replace(/\\\s*\n/g, "\n").replace(/\\\s*$/g, "")
    .replace(/([0-9#*])\uFE0F?\u20E3/g, "$1.")
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]\uFE0F?/gu, "")
    .replace(/\*\*([^*]+)\*\*|__([^_]+)__/g, "$1$2").replace(/(^|[\s(])\*([^*\n]+)\*(?=[\s.,;:!?)]|$)/gm, "$1$2")
    .replace(/^#{1,6}\s+/gm, "").replace(/^\s*[•*]\s+/gm, "- ")
    .replace(/([:.,;])\s+-\s+(?=\S)/g, "$1\n- ") // liste écrite sur une seule ligne : un tiret par ligne
    .replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
}

/* Réécriture d'un cas de vérification qui reprenait l'exemple déjà expliqué (variety.ts). */
const CASE_SYSTEM = `Tu écris UN cas de vérification pour un étudiant, en français, en tutoyant, texte brut, 60 mots au plus.
Il teste EXACTEMENT la même compétence que le cas d'origine (même notion, même distinction à faire), mais dans un contexte NOUVEAU : autres personnages, autres objets, autre lieu, autre situation que l'explication donnée. N'en réutilise aucun élément reconnaissable.
Il s'appuie uniquement sur ce que dit le cours. Il se termine par une seule question.`;
const CASE_SCHEMA = { type: "object", additionalProperties: false, required: ["question"], properties: { question: { type: "string", description: "Le mini-cas et sa question unique." } } } as const;
function casePrompt(r: TutorRequest, explanation: string, original: string, why: string): string {
  return [`Notion : ${r.notion.title}`, "Cours :", ...r.passages.map((p, i) => `[P${i + 1}] ${p.text}`), "", `Explication que l'étudiant vient de lire : ${explanation}`, "", `Cas d'origine (refusé : ${why}) : ${original}`, "", "Écris un nouveau cas, sur la même compétence, dans un autre contexte."].join("\n");
}

// Garde seulement les citations dont l'extrait figure vraiment dans le passage cité
export function checkCitations(cits: unknown, passages: Passage[]) {
  const out: { passage: number; page?: number; quote: string }[] = [];
  for (const c of Array.isArray(cits) ? cits : []) {
    const i = Number((c as { passage?: number })?.passage) - 1;
    const q = String((c as { quote?: string })?.quote || "").trim();
    if (!passages[i] || q.length < 8) continue;
    if (!norm(passages[i].text).includes(norm(q).replace(/^\.\.\.|\.\.\.$|…/g, "").trim())) continue;
    out.push({ passage: i + 1, page: passages[i].page, quote: q.slice(0, 300) });
  }
  return out.slice(0, 4);
}

/* Origines autorisées (G-01). L'application Desktop (Tauri 2) sert ses pages depuis tauri://localhost (macOS, Linux)
   et http://tauri.localhost (Windows) : sans elles, le compagnon, Pousse, la génération et Business sont refusés sur
   Desktop. Le secret TUTOR_ORIGINS, s'il existe, remplace cette liste : il doit alors contenir les trois valeurs. */
export const DEFAULT_ORIGINS = ["https://hmzr944.github.io", "tauri://localhost", "http://tauri.localhost"];
export function parseOrigins(v?: string | null): string[] {
  const list = (v ?? "").split(",").map((s) => s.trim().replace(/\/+$/, "")).filter(Boolean);
  return list.length ? [...new Set(list)] : [...DEFAULT_ORIGINS];
}

const month = (d: Date) => `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;

export async function handle(request: Request, deps: Deps): Promise<Response> {
  const origin = request.headers.get("origin") || "";
  const allow = deps.origins.includes(origin) ? origin : deps.origins[0];
  const cors = {
    "Access-Control-Allow-Origin": allow,
    "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
  };
  const json = (status: number, data: unknown) => new Response(JSON.stringify(data), { status, headers: { ...cors, "Content-Type": "application/json" } });
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
  if (request.method !== "POST") return json(405, { error: "méthode non autorisée" });

  const jwt = (request.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  const user = jwt ? await deps.getUser(jwt) : null;
  if (!user) return json(401, { error: "connexion requise" });

  let body: unknown;
  try { body = await request.json(); } catch { return json(400, { error: "JSON invalide" }); }
  // Suppression du compte : aucune IA, aucun quota. Confirmation écrite exigée ; refus si une organisation resterait sans propriétaire.
  if ((body as { task?: string })?.task === "delete_account") {
    if ((body as { confirm?: string }).confirm !== "SUPPRIMER") return json(400, { error: "confirmation manquante" });
    if (!deps.deleteAccount) return json(501, { error: "indisponible" });
    const r = await deps.deleteAccount(user.id);
    if (r === "owner") return json(409, { error: "proprietaire" });
    return r === "ok" ? json(200, { ok: true }) : json(500, { error: "suppression impossible" });
  }
  const m = month((deps.now || (() => new Date()))());
  // Quotas de l'offre de la personne (une erreur de lecture de l'offre donne les quotas gratuits, jamais un refus)
  let plan: Plan = "free";
  if (deps.planOf) { try { plan = (await deps.planOf(user.id)) === "plus" ? "plus" : "free"; } catch { plan = "free"; } }
  const L = limitsFor(deps, plan);
  deps = { ...deps, limit: L.limit, genLimit: L.genLimit, orgLimit: L.orgLimit };
  if ((body as { task?: string })?.task === "usage") {
    const [d, g, o] = await Promise.all([deps.usedThisMonth(user.id, m, "dialogue"), deps.usedThisMonth(user.id, m, "generation"), deps.usedThisMonth(user.id, m, "org")]);
    return json(200, { plan, month: m, dialogue: { used: d, limit: L.limit }, generation: { used: g, limit: L.genLimit }, org: { used: o, limit: L.orgLimit } });
  }
  if (GEN_TASKS.includes((body as { task?: GenTask })?.task as GenTask)) return generate(body, user.id, m, deps, json);
  if (ORG_TASKS.includes((body as { task?: OrgTask })?.task as OrgTask)) return org(body as Record<string, unknown>, user.id, m, deps, json);
  if (DECOUVERTE_TASKS.includes((body as { task?: DecouverteTask })?.task as DecouverteTask)) return decouverte(body as Record<string, unknown>, user.id, m, deps, json);
  if (LEARN_TASKS.includes((body as { task?: LearnTask })?.task as LearnTask)) return learning(body as Record<string, unknown>, user.id, m, deps, json);
  const v = validate(body);
  if (!v.ok) return json(400, { error: v.error });
  const req = v.req;

  const used = await deps.usedThisMonth(user.id, m, "dialogue");
  if (used >= deps.limit) return json(429, { error: "quota", used, limit: deps.limit });

  const ped = planFor(req);
  let res: ModelResult;
  try {
    res = await deps.callModel({ system: SYSTEM, user: buildPrompt(req, ped), schema: SCHEMA as unknown as Record<string, unknown>, effort: ped.intent === "answer" || req.mode === "enseigne" ? "medium" : "low" });
  } catch (e) {
    return modelFailure(e, "le tuteur ne répond pas pour l'instant", "dialogue", json);
  }
  const price = deps.price || PRICE;
  // Un seul enregistrement par échange (le quota compte les échanges), avec les jetons d'un éventuel second appel
  let tokIn = res.inputTokens, tokOut = res.outputTokens;
  const save = () => deps.record({ userId: user.id, month: m, mode: req.mode, model: res.model, inputTokens: tokIn, outputTokens: tokOut, costUsd: Math.round(((tokIn * price.input + tokOut * price.output) / 1e6) * 1e5) / 1e5, refused: res.stop === "refusal" });
  const usage = { used: used + 1, limit: deps.limit };
  if (res.stop === "refusal") { await save(); return json(200, { refused: true, reply: "Je ne peux pas répondre à cette demande. Reformule ta réponse en restant sur la notion du cours.", usage }); }

  let out: Record<string, unknown>;
  try { out = JSON.parse(res.text); } catch { await save(); return json(502, { error: "réponse illisible du tuteur", usage }); }
  const nexts = ["continuer", "relire_passage", "revoir_prerequis", "terminer"];
  const g = guard({ ...out, reply: plainText(String(out.reply || "")), question: plainText(String(out.question || "")) }, ped);
  /* Variété du cas de vérification (variety.ts) : il ne doit pas reprendre l'exemple qui vient d'être expliqué.
     Sinon : UN second appel, court, qui réécrit seulement le cas ; s'il échoue encore, repli sûr (l'élève invente
     son propre exemple). La pratique guidée est exclue : reposer la même question avec un indice y est voulu. */
  const caseCheck = { checked: false, ok: true, reused: [] as string[], retried: false, fallback: false };
  if (g.question && g.step !== "guided_practice") {
    const parts = splitCase(g.reply);
    g.reply = parts.reply;
    let caseText = [parts.lead, g.question].filter(Boolean).join(" ");
    const examples = [g.reply, ...(req.history || []).filter((t) => t.role === "tutor").slice(-4).map((t) => t.text)];
    const course = [req.notion.title, ...req.passages.map((p) => p.text)];
    let c = checkCase(caseText, examples, course);
    Object.assign(caseCheck, { checked: true, ok: c.ok, reused: c.reused });
    if (!c.ok) {
      caseCheck.retried = true;
      try {
        const r2 = await deps.callModel({ system: CASE_SYSTEM, user: casePrompt(req, g.reply, caseText, c.reason), schema: CASE_SCHEMA as unknown as Record<string, unknown>, effort: "low" });
        tokIn += r2.inputTokens; tokOut += r2.outputTokens;
        const q2 = plainText(String((JSON.parse(r2.text) as { question?: string }).question || "")).slice(0, 400);
        const c2 = checkCase(q2, examples, course);
        if (q2 && c2.ok) { caseText = q2; c = c2; }
      } catch { /* second appel impossible : repli ci-dessous */ }
      if (!c.ok) { caseText = fallbackQuestion(req.notion.title); caseCheck.fallback = true; }
      caseCheck.ok = true;
    }
    g.question = caseText;
  }
  await save();
  const verified = checkCitations(out.citations, req.passages);
  const dropped = (Array.isArray(out.citations) ? out.citations.length : 0) - verified.length; // citations inventées retirées
  const citations = verified.slice(0, 1); // une seule citation courte affichée
  const courseGap = !!out.course_gap;
  // « terminé » exige une réussite autonome : jamais après un indice, une démonstration ou une demande
  const done = !!out.done && g.quality === "juste" && ped.support === "autonome";
  return json(200, {
    reply: clip(req.ui === 2 || !g.question ? g.reply : `${g.reply}\n\n${g.question}`, 1400),
    question: g.question,
    step: g.step,
    quality: g.quality,
    verdict: courseGap && g.quality === "aucune" ? "hors_cours" : VERDICT_OF[g.quality],
    misconception: g.misconception,
    support: ped.support,
    case_check: caseCheck,
    intent: ped.intent,
    frustrated: ped.frustrated,
    hint_level: Math.max(0, Math.min(3, Number(out.hint_level) || 0)),
    citations,
    citations_dropped: dropped,
    beyond_course: clip(out.beyond_course, 200).trim(),
    course_gap: courseGap,
    correct_points: (Array.isArray(out.correct_points) ? out.correct_points : []).slice(0, 6).map((x) => clip(x, 200)),
    missing: (Array.isArray(out.missing) ? out.missing : []).slice(0, 6).map((x) => clip(x, 200)),
    done,
    next_activity: done ? "terminer" : nexts.includes(String(out.next_activity)) && out.next_activity !== "terminer" ? out.next_activity : "continuer",
    usage,
  });
}

/* Génération de contenu (enrichir une partie de PDF, rédiger un cours ou une notion).
   Mêmes garanties que le dialogue : connexion, quota vérifié avant l'appel, usage enregistré après, sortie revérifiée. */
async function generate(body: unknown, userId: string, m: string, deps: Deps, json: (s: number, d: unknown) => Response): Promise<Response> {
  const v = validateGen(body);
  if (!v.ok) return json(400, { error: v.error });
  const req = v.req;
  // Extraction d'un document d'organisation : la personne doit faire partie de l'équipe de contenu, et chaque passage
  // doit se trouver dans le PDF stocké (relu ici). Un passage absent du fichier est écarté avant tout appel au modèle.
  let unverified = 0;
  if (req.task === "extraire") {
    const role = deps.db ? await deps.db.role(userId, req.org!) : null;
    if (!role || !["admin", "manager", "expert"].includes(role)) return json(403, { error: "accès refusé" });
    const ver = deps.docVersion ? await deps.docVersion(req.version!) : null;
    if (!ver || ver.org_id !== req.org) return json(404, { error: "version du document introuvable" });
    let doc: StoredDoc;
    try { doc = await deps.docFile!(ver.storage_path); }
    catch (_e) { return json(502, { error: "le document stocké n'a pas pu être relu sur le serveur" }); }
    // Intégrité : l'empreinte du fichier stocké, calculée ici, doit être celle déclarée à l'envoi
    const integrity = integrityOf(ver.checksum, doc.sha256);
    if (deps.markIntegrity) await deps.markIntegrity(ver.id, integrity, doc.sha256, ver.org_id, userId, ver.checksum || null);
    if (integrity === "divergent") return json(409, { error: "intégrité : le fichier stocké ne correspond pas à l'empreinte déclarée à l'envoi ; extraction bloquée" });
    const pages = doc.pages;
    const { kept, dropped } = verifyPassages(req.passages || [], pages);
    unverified = dropped.length;
    if (!kept.length) return json(422, { error: "aucun passage envoyé ne figure dans le document stocké", unverified });
    req.passages = kept; req.text = kept.map((x) => x.text).join("\n\n");
  }
  const limit = deps.genLimit ?? 150;
  const used = await deps.usedThisMonth(userId, m, "generation");
  if (used >= limit) return json(429, { error: "quota", used, limit });
  const p = genPrompt(req);
  let res: ModelResult;
  try {
    res = await deps.callModel({ system: p.system, user: p.user, schema: p.schema, effort: req.task === "enrichir" ? "low" : "medium", maxTokens: p.maxTokens });
  } catch (e) {
    return modelFailure(e, "la génération ne répond pas pour l'instant", "generation", json);
  }
  const price = deps.price || PRICE;
  const cost = Math.round(((res.inputTokens * price.input + res.outputTokens * price.output) / 1e6) * 1e5) / 1e5;
  const refused = res.stop === "refusal";
  await deps.record({ userId, month: m, mode: req.task, model: res.model, inputTokens: res.inputTokens, outputTokens: res.outputTokens, costUsd: cost, refused });
  const usage = { used: used + 1, limit };
  if (refused) return json(200, { refused: true, usage });
  let out: Record<string, unknown>;
  try { out = JSON.parse(res.text); } catch { return json(502, { error: "réponse illisible", usage }); }
  return json(200, { ...cleanGen(req, out), usage, ...(req.task === "extraire" ? { unverified } : {}) });
}

/* Découverte Business : simulation de démonstration avant toute organisation. Connexion et quota du Client Mystère,
   aucune écriture en base hormis le journal des appels (mode « mystere »). */
async function decouverte(b: Record<string, unknown>, userId: string, m: string, deps: Deps, json: (s: number, d: unknown) => Response): Promise<Response> {
  const limit = deps.orgLimit ?? 400;
  let used = await deps.usedThisMonth(userId, m, "org");
  if (used >= limit) return json(429, { error: "quota", used, limit });
  const price = deps.price || PRICE;
  try {
    const out = await decouverteTask(b.task as DecouverteTask, b, {
      callModel: deps.callModel,
      onModel: async (r) => {
        used++;
        const cost = Math.round(((r.inputTokens * price.input + r.outputTokens * price.output) / 1e6) * 1e5) / 1e5;
        await deps.record({ userId, month: m, mode: "mystere", model: r.model, inputTokens: r.inputTokens, outputTokens: r.outputTokens, costUsd: cost, refused: r.stop === "refusal" });
      },
    });
    return json(200, { ...(out as Record<string, unknown>), usage: { used, limit } });
  } catch (e) {
    if (e instanceof DecouverteError) return json(e.status, { error: e.status === 503 ? "occupe" : e.message });
    return json(500, { error: "erreur interne", detail: String((e as Error)?.message || e).slice(0, 200) });
  }
}

/* Arbor Learning : fiche, jugement d'une explication, compagnon. Fiches au quota des générations ; jugement et
   compagnon au quota du dialogue (ce sont des échanges avec l'apprenant). */
async function learning(b: Record<string, unknown>, userId: string, m: string, deps: Deps, json: (s: number, d: unknown) => Response): Promise<Response> {
  const task = b.task as LearnTask;
  const gen = task === "fiche_rediger";
  const kind = gen ? "generation" : "dialogue";
  const limit = gen ? (deps.genLimit ?? 150) : deps.limit;
  let used = await deps.usedThisMonth(userId, m, kind);
  if (used >= limit) return json(429, { error: "quota", used, limit });
  const price = deps.price || PRICE;
  try {
    const out = await learnTask(task, b, {
      callModel: deps.callModel,
      onModel: async (r) => {
        used++;
        const cost = Math.round(((r.inputTokens * price.input + r.outputTokens * price.output) / 1e6) * 1e5) / 1e5;
        await deps.record({ userId, month: m, mode: gen ? "rediger_notion" : "socratique", model: r.model, inputTokens: r.inputTokens, outputTokens: r.outputTokens, costUsd: cost, refused: r.stop === "refusal" });
      },
    });
    return json(200, { ...(out as Record<string, unknown>), usage: { used, limit } });
  } catch (e) {
    if (e instanceof LearnError) return json(e.status, { error: e.message });
    return json(500, { error: "erreur interne", detail: String((e as Error)?.message || e).slice(0, 200) });
  }
}

/* Espace professionnel : rôle vérifié dans la base, preuves écrites ici, quota propre */
async function org(b: Record<string, unknown>, userId: string, m: string, deps: Deps, json: (s: number, d: unknown) => Response): Promise<Response> {
  if (!deps.db) return json(501, { error: "espace professionnel indisponible" });
  const task = b.task as OrgTask;
  const limit = deps.orgLimit ?? 400;
  let used = 0;
  if (needsModel(task)) {
    used = await deps.usedThisMonth(userId, m, "org");
    if (used >= limit) return json(429, { error: "quota", used, limit });
  }
  const price = deps.price || PRICE;
  try {
    const out = await orgTask(task, b, {
      userId, db: deps.db, callModel: deps.callModel,
      onModel: async (mode, r) => {
        used++;
        const cost = Math.round(((r.inputTokens * price.input + r.outputTokens * price.output) / 1e6) * 1e5) / 1e5;
        await deps.record({ userId, month: m, mode: mode as "mystere", model: r.model, inputTokens: r.inputTokens, outputTokens: r.outputTokens, costUsd: cost, refused: r.stop === "refusal" });
      },
    });
    return json(200, { ...(out as Record<string, unknown>), usage: { used, limit } });
  } catch (e) {
    if (e instanceof OrgError) return json(e.status, { error: e.status === 503 ? "occupe" : e.message });
    return json(500, { error: "erreur interne", detail: String((e as Error)?.message || e).slice(0, 200) });
  }
}
