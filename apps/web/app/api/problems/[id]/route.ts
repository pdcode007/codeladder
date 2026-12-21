import type { Difficulty, ProblemCard, ProblemType } from "@codeladder/types";
import { route } from "@/lib/server/route";
import { getProblem, updateProblem } from "@/lib/server/services/problems";

export const GET = route<{ id: string }>(({ user, params }) => getProblem(user, params.id));
export const PATCH = route<{ id: string }>(
  ({ user, params, body }) => updateProblem(user, params.id, body as { card?: ProblemCard; type?: ProblemType; difficulty?: Difficulty }),
  { roles: ["company"] },
);
