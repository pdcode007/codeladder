import { env } from "@/lib/server/env";
import { route } from "@/lib/server/route";

/** Who am I + which demo features are on (used by the top bar and role switcher). */
export const GET = route(async ({ user }) => ({ user, mocks: env.useMocks, demoMode: env.demoMode }), { public: true });
