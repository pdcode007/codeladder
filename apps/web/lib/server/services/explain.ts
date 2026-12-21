import * as M from "@codeladder/mock";
import type { ExplainRequest, ExplainResponse, SessionUser } from "@codeladder/types";
import { aiPost } from "../ai";
import { env } from "../env";
import { badRequest } from "../errors";
import { replayFiles } from "../mappers";
import { db } from "../prisma";

/** POST /explain — "What does this folder/file/line do?" with path:line references (F7). */
export async function explain(user: SessionUser, body: unknown): Promise<ExplainResponse> {
  const b = body as ExplainRequest & { replayId?: string };
  if (!b?.repo || !b?.question?.trim()) throw badRequest("repo and question are required.");
  if (b.question.length > 1000) throw badRequest("Keep the question under 1,000 characters.");

  if (env.useMocks) {
    const hit = M.recordedExplainAnswers.find((a) => a.match(b.question, b.path, b.startLine));
    return hit?.response ?? M.fallbackExplainAnswer;
  }

  // Replay repos may not be indexed: send the replay's file snapshot inline.
  let files: { path: string; content: string }[] = [];
  if (b.replayId) {
    const issue = await db().replayIssue.findUnique({ where: { id: b.replayId } });
    if (issue) files = replayFiles(issue).map(({ path, content }) => ({ path, content }));
  }
  const res = await aiPost(
    "/explain",
    { repo: b.repo, question: b.question, path: b.path ?? null, startLine: b.startLine ?? null, endLine: b.endLine ?? null, files },
    { userId: user.id },
  );
  return { answer: res.answer, references: res.references.map((r) => ({ path: r.path, line: r.line, endLine: r.endLine ?? undefined })), cached: res.cached };
}
