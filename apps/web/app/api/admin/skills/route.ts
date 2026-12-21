import { route } from "@/lib/server/route";
import { listSkills, upsertSkill } from "@/lib/server/services/admin";

export const GET = route(() => listSkills(), { roles: ["admin"] });
export const POST = route(({ body }) => upsertSkill(body as Parameters<typeof upsertSkill>[0]), { roles: ["admin"] });
