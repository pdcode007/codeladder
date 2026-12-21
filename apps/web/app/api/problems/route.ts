import type { ProblemType } from "@codeladder/types";
import { route } from "@/lib/server/route";
import { draftProblem, listProblems } from "@/lib/server/services/problems";

export const GET = route(({ user }) => listProblems(user));
export const POST = route(async ({ user, body }) => ({ problem: await draftProblem(user, body as { rawText?: string; type?: ProblemType; pdfBase64?: string }) }), { roles: ["company"] });
