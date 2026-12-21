import { NextResponse, type NextRequest } from "next/server";
import type { ApiError, Role, SessionUser } from "@codeladder/types";
import { env } from "./env";
import { HttpError, badRequest } from "./errors";
import { db } from "./prisma";
import { getCurrentUser, requireUser } from "./session";

export interface Ctx<P> {
  req: NextRequest;
  params: P;
  user: SessionUser;
  requestId: string;
  /** Parsed JSON body (empty object when there is none). */
  body: unknown;
}

interface Options {
  /** Roles allowed to call this route (admins always pass). Omit for any signed-in user. */
  roles?: Role[];
  /** Public routes don't need a user. */
  public?: boolean;
}

/** H10: log every API error with the user and route; never crash the client. */
async function logError(requestId: string, req: NextRequest, status: number, message: string, userId?: string) {
  console.error(`[api] request_id=${requestId} user=${userId ?? "-"} ${req.method} ${req.nextUrl.pathname} ${status} ${message}`);
  if (env.useMocks) return;
  try {
    await db().requestLog.create({
      data: { requestId, userId: userId ?? null, method: req.method, route: req.nextUrl.pathname, status, message: message.slice(0, 1000) },
    });
  } catch {
    // The database itself may be the thing that's down; console logging is enough then.
  }
}

/**
 * Wraps a route handler: resolves the user and role, parses JSON, assigns a request id,
 * supports `?simulateError=1` for demoing error states, and turns errors into ApiError JSON.
 */
export function route<P = Record<string, string>>(
  handler: (ctx: Ctx<P>) => Promise<unknown>,
  options: Options = {},
) {
  return async (req: NextRequest, context: { params: Promise<P> }) => {
    const requestId = req.headers.get("x-request-id") ?? crypto.randomUUID().slice(0, 12);
    let user: SessionUser | null = null;
    try {
      if (env.demoMode && req.nextUrl.searchParams.get("simulateError") === "1") {
        throw new HttpError(500, "simulated", "This is a simulated error to show the error state.");
      }
      user = options.public ? await getCurrentUser() : await requireUser(...(options.roles ?? []));
      let body: unknown = {};
      if (req.method !== "GET" && req.method !== "HEAD") {
        const text = await req.text();
        if (text) {
          try {
            body = JSON.parse(text);
          } catch {
            throw badRequest("Request body must be JSON.");
          }
        }
      }
      const params = context?.params ? await context.params : ({} as P);
      const data = await handler({ req, params, user: user as SessionUser, requestId, body });
      return NextResponse.json(data ?? { ok: true }, { headers: { "x-request-id": requestId } });
    } catch (err) {
      const status = err instanceof HttpError ? err.status : 500;
      const code = err instanceof HttpError ? err.code : "internal_error";
      const message = err instanceof HttpError ? err.message : "Something went wrong on our side.";
      await logError(requestId, req, status, err instanceof Error ? `${err.message}${err.stack && status === 500 ? `\n${err.stack}` : ""}` : String(err), user?.id);
      const payload: ApiError = { error: { code, message, requestId } };
      return NextResponse.json(payload, { status, headers: { "x-request-id": requestId } });
    }
  };
}
