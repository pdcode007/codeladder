import { env } from "@/lib/server/env";
import { forbidden } from "@/lib/server/errors";
import { resetStore } from "@/lib/server/mock-store";
import { route } from "@/lib/server/route";

/** Reset the in-memory demo data (mock mode). For the database, run `npm run reset`. */
export const POST = route(async () => {
  if (!env.useMocks) throw forbidden("Use `npm run reset` to reset the database.");
  resetStore();
  return { ok: true };
}, { roles: ["admin"] });
