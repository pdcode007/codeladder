import NextAuth, { type DefaultSession } from "next-auth";
import GitHub from "next-auth/providers/github";
import { PrismaAdapter } from "@auth/prisma-adapter";
import { cookies } from "next/headers";
import type { Role } from "@codeladder/types";
import { db } from "@/lib/server/prisma";
import { env } from "@/lib/server/env";

declare module "next-auth" {
  interface Session {
    user: { id: string; role: Role; username: string } & DefaultSession["user"];
  }
}

export const INVITE_COOKIE = "cl-invite";

/**
 * F1: Sign in with GitHub. Database sessions (Prisma) so role changes from /admin apply immediately.
 * First login creates User + StudentProfile with role "student". Company and mentor accounts
 * come from invite links (/invite/[token]); ADMIN_GITHUB_USERNAMES become admins.
 */
export const { handlers, auth, signIn, signOut } = NextAuth(() => ({
  // The adapter is only needed (and only valid) when the database is in use.
  adapter: env.useMocks ? undefined : (PrismaAdapter(db() as never) as never),
  session: { strategy: env.useMocks ? "jwt" : "database" },
  trustHost: true,
  providers: [GitHub],
  pages: { signIn: "/", error: "/" },
  callbacks: {
    async session({ session, user }) {
      if (user) {
        const row = await db().user.findUnique({ where: { id: user.id }, select: { role: true, githubUsername: true } });
        session.user.id = user.id;
        session.user.role = (row?.role ?? "student") as Role;
        session.user.username = row?.githubUsername ?? "";
      }
      return session;
    },
  },
  events: {
    async createUser({ user }) {
      if (!user.id) return;
      await db().studentProfile.create({ data: { userId: user.id } });
    },
    async signIn({ user, profile }) {
      if (!user.id || !profile) return;
      const login = String((profile as { login?: string }).login ?? "");
      const githubId = String(profile.id ?? "");
      let role: Role | undefined = env.adminGithubUsernames.includes(login.toLowerCase()) ? "admin" : undefined;

      // Invite links set a cookie before sign-in; consume it once.
      const jar = await cookies();
      const token = jar.get(INVITE_COOKIE)?.value;
      if (token) {
        const invite = await db().invite.findUnique({ where: { token } });
        if (invite && !invite.usedAt) {
          role = role ?? (invite.role as Role);
          await db().invite.update({ where: { token }, data: { usedAt: new Date(), usedById: user.id } });
          if (invite.role === "company" && invite.companyId) {
            await db().companyMember.upsert({
              where: { userId: user.id },
              create: { userId: user.id, companyId: invite.companyId },
              update: { companyId: invite.companyId },
            });
          }
          if (invite.role === "mentor") {
            await db().mentorProfile.upsert({ where: { userId: user.id }, create: { userId: user.id }, update: {} });
          }
        }
        jar.delete(INVITE_COOKIE);
      }

      await db().user.update({
        where: { id: user.id },
        data: { githubId, githubUsername: login || undefined, ...(role ? { role } : {}) },
      });
    },
  },
}));
