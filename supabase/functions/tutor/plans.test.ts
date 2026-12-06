// B-02 · quotas par offre : l'offre « plus » ne change quelque chose que si ses quotas sont configurés, et ne peut
// jamais réduire les quotas gratuits.  deno test --allow-net --allow-env supabase/functions/tutor/plans.test.ts
import { assertEquals } from "jsr:@std/assert@1";
import { type Deps, handle, limitsFor, type Plan } from "./handler.ts";

const ask = (body: unknown) => new Request("http://localhost/tutor", { method: "POST", headers: { origin: "https://hmzr944.github.io", authorization: "Bearer ok", "content-type": "application/json" }, body: JSON.stringify(body) });
const turn = { mode: "socratique", notion: { title: "Volcans", course: "Géologie" }, message: "Le magma remonte.",
  passages: [{ page: 2, text: "Le magma remonte vers la surface par les fissures de la croûte terrestre." }] };
function deps(plan: Plan | "boom", used: number, plusLimits?: Deps["plusLimits"]): { d: Deps; calls: () => number } {
  let n = 0;
  return {
    calls: () => n,
    d: {
      limit: 60, genLimit: 150, orgLimit: 400, origins: ["https://hmzr944.github.io"], plusLimits,
      planOf: async () => { if (plan === "boom") throw new Error("base indisponible"); return plan; },
      getUser: async () => ({ id: "u1" }),
      usedThisMonth: async () => used,
      record: async () => {},
      callModel: async () => {
        n++;
        return { text: JSON.stringify({ reply: "Par où remonte-t-il ?", verdict: "partiel", misconception: "", hint_level: 0, citations: [{ passage: 1, quote: "Le magma remonte vers la surface" }], correct_points: [], missing: [], done: false, next_activity: "continuer" }),
          model: "m", inputTokens: 1, outputTokens: 1, stop: "end_turn" };
      },
    },
  };
}

Deno.test("limitsFor : gratuit par défaut ; « plus » sans configuration = quotas gratuits", () => {
  const base = { limit: 60, genLimit: 150, orgLimit: 400 };
  assertEquals(limitsFor(base, "free"), { ...base, plan: "free" });
  assertEquals(limitsFor(base, "plus"), { ...base, plan: "free" });
  assertEquals(limitsFor({ ...base, plusLimits: { limit: 0, genLimit: 0, orgLimit: 0 } }, "plus"), { ...base, plan: "plus" });
});

Deno.test("limitsFor : une limite « plus » plus basse, absente ou invalide retombe sur la limite gratuite", () => {
  const r = limitsFor({ limit: 60, genLimit: 150, orgLimit: 400, plusLimits: { limit: 300, genLimit: 20, orgLimit: Number.NaN } }, "plus");
  assertEquals([r.limit, r.genLimit, r.orgLimit], [300, 150, 400]);
});

Deno.test("dialogue : au-delà du quota gratuit, refus 429 pour l'offre gratuite, accepté pour « plus » configurée", async () => {
  const free = deps("free", 60, { limit: 300 });
  assertEquals((await handle(ask(turn), free.d)).status, 429);
  assertEquals(free.calls(), 0);
  const plus = deps("plus", 60, { limit: 300 });
  const r = await handle(ask(turn), plus.d);
  assertEquals(r.status, 200);
  assertEquals((await r.json()).usage, { used: 61, limit: 300 });
});

Deno.test("offre illisible (base indisponible) : quotas gratuits, jamais un refus de service", async () => {
  const x = deps("boom", 10, { limit: 300 });
  const r = await handle(ask(turn), x.d);
  assertEquals(r.status, 200);
  assertEquals((await r.json()).usage.limit, 60);
});

Deno.test("tâche usage : offre et consommation du mois, sans appel au modèle", async () => {
  const x = deps("plus", 12, { limit: 300, genLimit: 500 });
  const r = await handle(ask({ task: "usage" }), x.d);
  const j = await r.json();
  assertEquals([r.status, j.plan, j.dialogue, j.generation, j.org, x.calls()], [200, "plus", { used: 12, limit: 300 }, { used: 12, limit: 500 }, { used: 12, limit: 400 }, 0]);
});
