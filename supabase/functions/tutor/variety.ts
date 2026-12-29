// Variété des cas de vérification. Pur et déterministe, sans IA.
//
// Défaut mesuré sur le vrai modèle (10/12/2026) : après avoir expliqué avec l'exemple « un mécanicien change les
// plaquettes de frein », Pousse vérifiait avec « Un technicien change les plaquettes de frein : ingénierie ou
// mécanique ? ». L'élève n'avait qu'à reconnaître l'exemple : on mesurait la mémoire de la phrase, pas la compétence.
//
// Règle : le cas de vérification
//   1. ne réutilise pas les éléments reconnaissables des exemples déjà donnés (objets, personnages, situations) ;
//   2. reste ancré sur la même compétence : il emploie le vocabulaire du cours ou de la notion.
// « Reconnaissable » = mot porteur de sens (pas un mot outil) qui figure dans l'exemple mais PAS dans le cours :
// le vocabulaire du cours (ingénierie, mécanique, réseau, masque…) doit pouvoir revenir, c'est la compétence testée.

const STOP = new Set(("alors aussi autre autres avant avec avoir bien cela celle celui cette ceux chaque comme comment dans depuis donc dont elle elles encore entre etre etait fait faire faut font leur leurs lors mais meme moins notre nous peut plus pour pourquoi quand quel quelle quelles quels sans selon sera sont sous tout toute toutes tous tres une votre vous cest quil quelle quest deja ensuite puis exemple exemples imagine prenons situation question reponse classe classifie indique explique dirais ferais serait fait-il voici donne dis peux-tu pourrais-tu mini-cas mini cas activite action personne quelqu'un quelquun lequel laquelle lesquels plutot tandis alors-que travail travaille travaillent realise realiser effectue effectuer s'agit agit ").split(/\s+/).filter(Boolean));

// Mots du métier d'enseignant (consignes, pas éléments d'un exemple) : ils reviennent légitimement d'une question à l'autre
const META = "definition definitions activite activites principal principale principales difference differences differe differencie cours notion notions terme termes phrase phrases etape etapes phase phases role roles concret concrete tache taches mots reformule reformuler citer cite resume resumer idee idees partie parties element elements domaine domaines formulation correcte correct inclure incluant";
for (const w of META.split(" ")) STOP.add(w);

const fold = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[’']/g, "'");
// Racine grossière : retire l'élision, le pluriel et coupe à 7 lettres (plaquette/plaquettes, change/changer/changent).
const root = (w: string) => w.replace(/^[a-z]{1,2}'/, "").replace(/(s|x)$/, "").slice(0, 7);
function words(text: string): string[] {
  return (fold(text).match(/[a-z][a-z'-]{3,}/g) || []).map((w) => w.replace(/^[a-z]{1,2}'/, "")).filter((w) => w.length >= 4 && !STOP.has(w));
}
export function vocabulary(courseTexts: string[]): Set<string> {
  return new Set(courseTexts.flatMap(words).map(root));
}
/* Termes reconnaissables d'un texte : ni mots outils, ni vocabulaire du cours */
export function distinctive(text: string, vocab: Set<string>): Set<string> {
  return new Set(words(text).map(root).filter((r) => r.length >= 4 && !vocab.has(r)));
}

export interface CaseCheck { ok: boolean; reused: string[]; anchored: boolean; reason: string }
/* Vérifie un cas de vérification par rapport aux exemples déjà donnés (texte du tuteur) et au cours.
   Réutilisation = au moins 2 termes reconnaissables en commun (un seul peut être fortuit : « voiture », « usine »). */
export function checkCase(caseText: string, examples: string[], course: string[]): CaseCheck {
  if (!caseText.trim()) return { ok: true, reused: [], anchored: true, reason: "pas de cas" };
  const vocab = vocabulary(course);
  const seen = new Set(examples.flatMap((e) => [...distinctive(e, vocab)]));
  const reused = [...distinctive(caseText, vocab)].filter((r) => seen.has(r));
  // Ancrage exigé pour un vrai cas (une mise en situation de 12 mots ou plus) ; une relance courte (« Peux-tu
  // reformuler ? ») porte implicitement sur ce qui vient d'être dit.
  const isCase = caseText.trim().split(/\s+/).length >= 12;
  const anchored = !isCase || words(caseText).some((w) => vocab.has(root(w)));
  const ok = reused.length < 2 && anchored;
  return { ok, reused, anchored, reason: ok ? "contexte nouveau, même compétence" : reused.length >= 2 ? `reprend l'exemple déjà donné (${reused.join(", ")})` : "ne porte plus sur la notion du cours" };
}

/* Le mini-cas peut arriver en fin de texte (« Mini-cas : … ») : on le rattache à la question pour l'examiner en entier. */
export function splitCase(reply: string): { reply: string; lead: string } {
  const m = reply.match(/\n\s*((?:mini[\s‑-]?cas|cas pratique|petit cas|situation|exercice)\s*:[\s\S]*)$/i);
  return m ? { reply: reply.slice(0, m.index).trim(), lead: m[1].trim() } : { reply, lead: "" };
}

/* Repli sûr si le modèle réutilise encore l'exemple : l'élève produit lui-même un exemple NOUVEAU (vérification
   par génération d'exemple), ce qui teste la même notion dans un contexte que Pousse n'a pas fourni. */
export const fallbackQuestion = (notion: string) => `Donne un exemple à toi, dans un contexte différent de celui que je viens de citer, où « ${notion} » intervient, et dis pourquoi.`;

/* Assemble le mini-cas sans répétition : le modèle écrivait parfois la situation dans le texte (« Mini-cas : X. »)
   ET la reprenait dans la question (« X : est-ce … ? ») ; l'élève lisait deux fois la même phrase (mesure du 10/12). */
export function joinCase(lead: string, question: string): string {
  const key = (t: string) => t.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/^(mini[\s‑-]?cas|cas pratique|petit cas|situation|exercice)\s*:\s*/i, "").replace(/[^a-z0-9]+/g, " ").trim();
  const sentences = [lead, question].filter(Boolean).join(" ").split(/(?<=[.!?])\s+/).filter((x) => x.trim());
  const out: string[] = [];
  for (let i = 0; i < sentences.length; i++) {
    const k = key(sentences[i]), next = sentences.slice(i + 1).map(key).join(" ");
    if (k && next.includes(k)) continue; // phrase reprise plus loin : on garde la version complète
    out.push(sentences[i]);
  }
  return out.join(" ").replace(/^(mini[\s‑-]?cas|cas pratique|petit cas)\s*:\s*/i, "").trim();
}

