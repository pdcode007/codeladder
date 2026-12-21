import { cookies } from "next/headers";
import { INVITE_COOKIE } from "@/auth";
import { route } from "@/lib/server/route";
import { inviteInfo } from "@/lib/server/services/admin";

export const GET = route<{ token: string }>(({ params }) => inviteInfo(params.token), { public: true });

/** Remember the invite for the next GitHub sign-in (consumed in auth.ts). */
export const POST = route<{ token: string }>(async ({ params }) => {
  const info = await inviteInfo(params.token);
  if (info.valid) (await cookies()).set(INVITE_COOKIE, params.token, { path: "/", sameSite: "lax", httpOnly: true, maxAge: 60 * 30 });
  return info;
}, { public: true });
