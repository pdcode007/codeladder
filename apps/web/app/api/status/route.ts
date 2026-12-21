import { route } from "@/lib/server/route";
import { getStatus } from "@/lib/server/services/status";

/** H12: public so it can be checked before signing in for a demo. */
export const GET = route(() => getStatus(), { public: true });
