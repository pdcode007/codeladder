import { route } from "@/lib/server/route";
import { submitWork } from "@/lib/server/services/problems";

export const POST = route<{ id: string }>(({ user, params, body }) => submitWork(user, params.id, body as { summary?: string; prUrl?: string }), { roles: ["student"] });
