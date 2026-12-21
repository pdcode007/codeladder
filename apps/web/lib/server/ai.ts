import type { AI } from "@codeladder/types";
import { env } from "./env";
import { unavailable } from "./errors";

type Paths = AI.paths;
type PostPath = { [P in keyof Paths]: Paths[P] extends { post: unknown } ? P : never }[keyof Paths];
type Body<P extends PostPath> = Paths[P] extends {
  post: { requestBody: { content: { "application/json": infer B } } };
}
  ? B
  : never;
type Res<P extends PostPath> = Paths[P] extends {
  post: { responses: { 200: { content: { "application/json": infer R } } } };
}
  ? R
  : never;

/**
 * Typed call to the FastAPI AI service. Request and response shapes come from the
 * generated OpenAPI types (H5), so the two sides can't drift apart.
 */
export async function aiPost<P extends PostPath>(
  path: P,
  body: Body<P>,
  opts: { requestId?: string; userId?: string; timeoutMs?: number } = {},
): Promise<Res<P>> {
  let res: Response;
  try {
    res = await fetch(`${env.aiServiceUrl}${path}`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        ...(opts.requestId ? { "x-request-id": opts.requestId } : {}),
        ...(opts.userId ? { "x-user-id": opts.userId } : {}),
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(opts.timeoutMs ?? 120_000),
      cache: "no-store",
    });
  } catch {
    throw unavailable("The AI service isn't reachable. Check /status.");
  }
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw unavailable(`AI service error ${res.status} on ${path}${text ? `: ${text.slice(0, 200)}` : ""}`);
  }
  return (await res.json()) as Res<P>;
}

export async function aiHealth(): Promise<{ ok: boolean; latencyMs: number; body: AI.components["schemas"]["HealthResponse"] | null }> {
  const start = Date.now();
  try {
    const res = await fetch(`${env.aiServiceUrl}/health`, { signal: AbortSignal.timeout(4000), cache: "no-store" });
    const body = res.ok ? ((await res.json()) as AI.components["schemas"]["HealthResponse"]) : null;
    return { ok: res.ok, latencyMs: Date.now() - start, body };
  } catch {
    return { ok: false, latencyMs: Date.now() - start, body: null };
  }
}
