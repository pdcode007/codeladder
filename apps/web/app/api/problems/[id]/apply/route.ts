import type { ApplyRequest } from "@codeladder/types";
import { route } from "@/lib/server/route";
import { applyToProblem } from "@/lib/server/services/problems";

export const POST = route<{ id: string }>(({ user, params, body }) => applyToProblem(user, params.id, body as ApplyRequest), { roles: ["student"] });
