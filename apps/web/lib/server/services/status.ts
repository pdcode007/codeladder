import type { StatusCheck, StatusResponse } from "@codeladder/types";
import { aiHealth } from "../ai";
import { env } from "../env";
import { publicOctokit } from "../github";
import { db } from "../prisma";
import { redis } from "../redis";

async function timed(name: StatusCheck["name"], fn: () => Promise<string>): Promise<StatusCheck> {
  const start = Date.now();
  try {
    const detail = await Promise.race([fn(), new Promise<string>((_, rej) => setTimeout(() => rej(new Error("timed out after 5 s")), 5000))]);
    return { name, ok: true, latencyMs: Date.now() - start, detail };
  } catch (e) {
    return { name, ok: false, latencyMs: Date.now() - start, detail: e instanceof Error ? e.message : String(e) };
  }
}

/** H12: is every moving part alive? Shown at /status before a demo. */
export async function getStatus(): Promise<StatusResponse> {
  const ai = aiHealth();
  const checks = await Promise.all([
    timed("database", async () => {
      if (env.useMocks && !env.databaseUrl) return "Mock mode — no database needed";
      try {
        await db().$queryRaw`SELECT 1`;
      } catch {
        throw new Error(`Can't connect to ${env.databaseUrl.replace(/\/\/[^@]*@/, "//")}`);
      }
      return "Connected";
    }),
    timed("redis", async () => {
      const r = redis();
      if (!r) {
        if (env.useMocks) return "Mock mode — not needed";
        throw new Error("REDIS_URL is not set");
      }
      if (r.status === "wait") await r.connect().catch(() => undefined);
      const pong = await r.ping().catch(() => {
        throw new Error(`Can't connect to ${env.redisUrl.replace(/\/\/[^@]*@/, "//")}`);
      });
      return pong === "PONG" ? "Connected" : pong;
    }),
    timed("ai_service", async () => {
      const h = await ai;
      if (!h.ok) throw new Error(`Not reachable at ${env.aiServiceUrl}`);
      return `OK${h.body?.mocks ? " (mock answers)" : ""}`;
    }),
    timed("github", async () => {
      const res = await publicOctokit().rest.rateLimit.get();
      const core = res.data.resources.core;
      if (core.remaining === 0) throw new Error(`Rate limit used up; resets ${new Date(core.reset * 1000).toLocaleTimeString()}`);
      return `${core.remaining}/${core.limit} requests left${env.githubToken ? "" : " (no GITHUB_TOKEN)"}`;
    }),
    timed("llm", async () => {
      const h = await ai;
      if (!h.ok) throw new Error("Unknown — AI service is down");
      const b = h.body;
      if (!b) throw new Error("No health body");
      if (b.mocks) return "Mock mode — recorded answers";
      if (b.llm === "none") throw new Error("No LLM_API_KEY or OLLAMA_URL; using rule-based fallbacks");
      if (b.llm === "recorded-only") return "Offline — recorded answers only (LLM_OFFLINE)";
      return b.llm === "anthropic" ? "Anthropic API key set" : "Ollama";
    }),
  ]);
  // In mock mode the web app needs none of these, so a missing service is shown but not counted as a failure.
  const optional: StatusCheck["name"][] = ["database", "redis", "ai_service", "llm"];
  const final = env.useMocks
    ? checks.map((c) => (c.ok || !optional.includes(c.name) ? c : { ...c, ok: true, detail: `Not needed in mock mode (${c.detail})` }))
    : checks;
  return { mocks: env.useMocks, checkedAt: new Date().toISOString(), checks: final };
}
