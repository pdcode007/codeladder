import { cookies } from "next/headers";
import { env } from "@/lib/server/env";
import { forbidden } from "@/lib/server/errors";
import { route } from "@/lib/server/route";
import { IMPERSONATE_COOKIE } from "@/lib/server/session";

/** H7: "Log in as" a seeded user (DEMO_MODE only). Send { userId: null } to stop. */
export const POST = route(async ({ body, user }) => {
  if (!env.demoMode) throw forbidden("“Log in as” is only available when DEMO_MODE=true.");
  if (user.impersonatedBy) throw forbidden("Stop impersonating first.");
  const userId = (body as { userId?: string | null }).userId ?? null;
  const jar = await cookies();
  if (userId) jar.set(IMPERSONATE_COOKIE, userId, { path: "/", sameSite: "lax", httpOnly: true, maxAge: 60 * 60 * 8 });
  else jar.delete(IMPERSONATE_COOKIE);
  return { impersonating: userId };
}, { roles: ["admin"] });

/** Stop impersonating — allowed for the impersonated session too. */
export const DELETE = route(async () => {
  (await cookies()).delete(IMPERSONATE_COOKIE);
  return { impersonating: null };
});
