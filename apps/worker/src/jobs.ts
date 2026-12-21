import { indexRepo } from "./jobs/indexRepo.ts";
import { mineReplays } from "./jobs/mineReplays.ts";
import { syncIssues } from "./jobs/syncIssues.ts";
import { weeklySummary } from "./jobs/weeklySummary.ts";

/** Keep names in sync with apps/web/lib/server/services/jobs.ts. */
export const QUEUE_NAME = "codeladder";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const HANDLERS: Record<string, (data: any) => Promise<string>> = {
  "sync-issues": syncIssues,
  "index-repo": indexRepo,
  "mine-replays": mineReplays,
  "weekly-summary": weeklySummary,
};

/** Repeating schedules (BullMQ job schedulers; safe to re-register on every start). */
export const SCHEDULES: { id: string; name: string; pattern?: string; every?: number }[] = [
  { id: "sync-issues-6h", name: "sync-issues", every: 6 * 60 * 60 * 1000 },
  { id: "mine-replays-daily", name: "mine-replays", pattern: "0 3 * * *" },
  { id: "weekly-summary-monday", name: "weekly-summary", pattern: "0 8 * * 1" },
];
