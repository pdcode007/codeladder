import type { Problem } from "@codeladder/types";
import { route } from "@/lib/server/route";
import { setProblemStatus } from "@/lib/server/services/admin";

export const PATCH = route<{ id: string }>(({ params, body }) => setProblemStatus(params.id, (body as { status: Problem["status"] }).status), { roles: ["admin"] });
