import { cookies } from "next/headers";
import type { Role, SessionUser } from "@codeladder/types";
import { auth } from "@/auth";
import { env } from "./env";
import { forbidden, unauthorized } from "./errors";
import { db } from "./prisma";

export const ROLE_COOKIE = "cl-role";
export const IMPERSONATE_COOKIE = "cl-impersonate";

/** Seeded demo users (same ids in mock data and in the seeded database). */
export const DEMO_USERS: Record<Exclude<Role, "admin">, SessionUser> & { admin: SessionUser } = {
  student: { id: "s1", name: "Aarav Sharma", username: "aarav", role: "student" },
  company: { id: "cu1", name: "Nimbus Labs", username: "nimbus-labs", role: "company" },
  mentor: { id: "m1", name: "Dr. Meera Iyer", username: "meera-iyer", role: "mentor" },
  admin: { id: "admin", name: "Demo admin", username: "admin", role: "admin" },
};

function isRole(v: string | undefined): v is Role {
  return v === "student" || v === "company" || v === "mentor" || v === "admin";
}

/**
 * Who is making this request?
 * - USE_MOCKS=true: the demo user for the role picked in the role switcher (cookie).
 * - Otherwise: the Auth.js session; admins can "log in as" a seeded user (H7) in DEMO_MODE.
 */
export async function getCurrentUser(): Promise<SessionUser | null> {
  const jar = await cookies();
  if (env.useMocks) {
    const role = jar.get(ROLE_COOKIE)?.value;
    return DEMO_USERS[isRole(role) ? role : "student"];
  }

  const session = await auth();
  if (!session?.user?.id) return null;
  const me: SessionUser = {
    id: session.user.id,
    name: session.user.name ?? session.user.username,
    username: session.user.username,
    role: session.user.role,
    avatarUrl: session.user.image ?? null,
  };

  const target = jar.get(IMPERSONATE_COOKIE)?.value;
  if (me.role === "admin" && env.demoMode && target && target !== me.id) {
    const u = await db().user.findUnique({ where: { id: target } });
    if (u) {
      return { id: u.id, name: u.name ?? u.githubUsername ?? "User", username: u.githubUsername ?? u.id, role: u.role as Role, avatarUrl: u.image, impersonatedBy: me.id };
    }
  }
  return me;
}

/** Throws 401/403 unless the user is signed in (and has one of `roles`, admins always pass). */
export async function requireUser(...roles: Role[]): Promise<SessionUser> {
  const user = await getCurrentUser();
  if (!user) throw unauthorized();
  if (roles.length && !roles.includes(user.role) && user.role !== "admin") throw forbidden();
  return user;
}
