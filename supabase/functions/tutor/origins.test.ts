// G-01 · origines autorisées : le Desktop (Tauri 2) doit pouvoir appeler « tutor », un site tiers non.
//   deno test --allow-net --allow-env supabase/functions/tutor/origins.test.ts
import { assertEquals } from "jsr:@std/assert@1";
import { DEFAULT_ORIGINS, type Deps, handle, parseOrigins } from "./handler.ts";

const deps = (origins: string[]): Deps => ({
  limit: 3, origins,
  getUser: async (jwt) => (jwt === "jeton-valide" ? { id: "u1" } : null),
  usedThisMonth: async () => 0,
  record: async () => {},
  callModel: async () => { throw new Error("aucun appel au modèle attendu"); },
});
const preflight = (origin: string) => new Request("http://localhost/tutor", { method: "OPTIONS", headers: { origin, "access-control-request-method": "POST" } });

Deno.test("origines par défaut : site GitHub Pages, Desktop macOS/Linux (tauri://localhost) et Windows (http://tauri.localhost)", () => {
  assertEquals(parseOrigins(""), DEFAULT_ORIGINS);
  assertEquals(parseOrigins(undefined), DEFAULT_ORIGINS);
  assertEquals(DEFAULT_ORIGINS.includes("tauri://localhost") && DEFAULT_ORIGINS.includes("http://tauri.localhost"), true);
});

Deno.test("secret TUTOR_ORIGINS : il remplace la liste ; espaces, doublons et barre finale nettoyés", () => {
  assertEquals(parseOrigins(" https://a.example , https://a.example/ ,tauri://localhost "), ["https://a.example", "tauri://localhost"]);
});

Deno.test("pré-vol CORS : chaque origine Desktop est renvoyée telle quelle (le navigateur de Tauri accepte la réponse)", async () => {
  for (const o of ["tauri://localhost", "http://tauri.localhost", "https://hmzr944.github.io"]) {
    const r = await handle(preflight(o), deps(parseOrigins("")));
    assertEquals(r.status, 204);
    assertEquals(r.headers.get("access-control-allow-origin"), o);
    assertEquals(r.headers.get("vary"), "Origin");
  }
});

Deno.test("pré-vol CORS : un site tiers ne reçoit pas son origine (le navigateur bloque l'appel)", async () => {
  const r = await handle(preflight("https://site-tiers.example"), deps(parseOrigins("")));
  assertEquals(r.headers.get("access-control-allow-origin"), "https://hmzr944.github.io");
});

Deno.test("ancienne configuration de production (site seul) : le Desktop est refusé — c'est le défaut G-01 à corriger par le secret", async () => {
  const r = await handle(preflight("tauri://localhost"), deps(parseOrigins("https://hmzr944.github.io")));
  assertEquals(r.headers.get("access-control-allow-origin") === "tauri://localhost", false);
});

Deno.test("l'origine n'est pas une autorisation : sans jeton valide, même depuis le Desktop, 401", async () => {
  const r = await handle(new Request("http://localhost/tutor", { method: "POST", headers: { origin: "tauri://localhost", "content-type": "application/json" }, body: "{}" }), deps(parseOrigins("")));
  assertEquals(r.status, 401);
});
