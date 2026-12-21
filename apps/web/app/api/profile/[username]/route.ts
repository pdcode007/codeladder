import { route } from "@/lib/server/route";
import { getProfile } from "@/lib/server/services/student";

/** Public profile (F10) — anyone can view; privacy settings decide what's shown. */
export const GET = route<{ username: string }>(({ user, params }) => getProfile(params.username, user ?? null), { public: true });
