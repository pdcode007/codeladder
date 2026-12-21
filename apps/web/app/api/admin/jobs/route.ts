import { route } from "@/lib/server/route";
import { triggerJob } from "@/lib/server/services/admin";

export const POST = route(({ user, body }) => triggerJob(user, body as Parameters<typeof triggerJob>[1]), { roles: ["admin"] });
