import type { ApiError } from "@codeladder/types";

/** Error thrown by `api()` with the server's friendly message and request id (H10). */
export class ApiClientError extends Error {
  constructor(
    message: string,
    public status: number,
    public code: string,
    public requestId: string,
  ) {
    super(message);
  }
}

/**
 * Typed fetch for our own /api routes. Pass the expected response type:
 * `const me = await api<MeResponse>("/api/me")`.
 */
export async function api<T>(path: string, init: { method?: string; body?: unknown; signal?: AbortSignal } = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(path, {
      method: init.method ?? (init.body === undefined ? "GET" : "POST"),
      headers: init.body === undefined ? undefined : { "content-type": "application/json" },
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
      signal: init.signal,
      cache: "no-store",
    });
  } catch (e) {
    if ((e as Error).name === "AbortError") throw e;
    throw new ApiClientError("Can't reach the server. Check your connection and try again.", 0, "network", "");
  }
  const text = await res.text();
  const data = text ? (JSON.parse(text) as unknown) : null;
  if (!res.ok) {
    const err = (data as ApiError | null)?.error;
    throw new ApiClientError(err?.message ?? `Request failed (${res.status}).`, res.status, err?.code ?? "unknown", err?.requestId ?? res.headers.get("x-request-id") ?? "");
  }
  return data as T;
}

/** Adds ?simulateError=1 when the page URL has it, so the error state can be demoed on any screen. */
export function withDemoFlags(path: string): string {
  if (typeof window === "undefined") return path;
  if (!new URLSearchParams(window.location.search).has("simulateError")) return path;
  return path + (path.includes("?") ? "&" : "?") + "simulateError=1";
}
