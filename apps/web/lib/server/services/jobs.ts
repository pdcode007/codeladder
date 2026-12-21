import { Queue } from "bullmq";
import { env } from "../env";
import { unavailable } from "../errors";

/** Job names shared with apps/worker (keep in sync with apps/worker/src/jobs.ts). */
export type JobName = "sync-issues" | "index-repo" | "mine-replays" | "weekly-summary" | "sandbox-review";

export const QUEUE_NAME = "codeladder";

const g = globalThis as unknown as { __queue?: Queue };

function queue(): Queue {
  if (!env.redisUrl) throw unavailable("Background jobs need REDIS_URL.");
  g.__queue ??= new Queue(QUEUE_NAME, { connection: { url: env.redisUrl, maxRetriesPerRequest: null } });
  return g.__queue;
}

/** Queue a background job for apps/worker. In mock mode jobs are accepted and ignored. */
export async function enqueue(name: JobName, data: Record<string, unknown> = {}): Promise<{ jobId: string; queued: boolean }> {
  if (env.useMocks) return { jobId: `mock-${Date.now()}`, queued: false };
  const job = await queue().add(name, data, { attempts: 3, backoff: { type: "exponential", delay: 30_000 }, removeOnComplete: 200, removeOnFail: 500 });
  return { jobId: job.id ?? "", queued: true };
}
