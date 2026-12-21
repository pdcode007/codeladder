import { cookies } from "next/headers";
import type { Role } from "@codeladder/types";
import { env } from "@/lib/server/env";
import { badRequest, forbidden } from "@/lib/server/errors";
import { route } from "@/lib/server/route";
import { DEMO_USERS, ROLE_COOKIE } from "@/lib/server/session";

/** H7 (mock mode): switch between the demo student, company and mentor. */
export const POST = route(async ({ body }) => {
  if (!env.useMocks) throw forbidden("Role switching is for mock mode. Admins can use “Log in as” in /admin.");
  const role = (body as { role?: Role }).role;
  if (!role || !(role in DEMO_USERS)) throw badRequest("Unknown role.");
  (await cookies()).set(ROLE_COOKIE, role, { path: "/", sameSite: "lax", httpOnly: false, maxAge: 60 * 60 * 24 * 30 });
  return { user: DEMO_USERS[role] };
}, { public: true });
