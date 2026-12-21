import type { Milestone } from "@codeladder/types";

export const milestones: Milestone[] = [
  { id: "ms1", teamId: "t1", title: "Kick-off + data walkthrough with Greenleaf", dueDate: "2026-11-25", status: "done", evidenceUrl: "https://github.com/greenleaf-sprout/yield-dashboard/pull/1", needsSignoff: false, signedOff: true },
  { id: "ms2", teamId: "t1", title: "FastAPI: /yield and /rainfall endpoints", dueDate: "2026-12-05", status: "done", evidenceUrl: "https://github.com/greenleaf-sprout/yield-dashboard/pull/7", needsSignoff: true, signedOff: true },
  { id: "ms3", teamId: "t1", title: "Yield chart with crop + village filters", dueDate: "2026-12-22", status: "doing", evidenceUrl: "https://github.com/greenleaf-sprout/yield-dashboard/pull/12", needsSignoff: true, signedOff: false },
  { id: "ms4", teamId: "t1", title: "Rainfall overlay + accessible colour palette", dueDate: "2026-12-29", status: "doing", evidenceUrl: null, needsSignoff: false, signedOff: false },
  { id: "ms5", teamId: "t1", title: "Deploy demo + handover doc", dueDate: "2027-01-08", status: "todo", evidenceUrl: null, needsSignoff: true, signedOff: false },
  { id: "ms6", teamId: "t1", title: "Final review with co-operative leads", dueDate: "2027-01-12", status: "todo", evidenceUrl: null, needsSignoff: true, signedOff: false },
  { id: "ms7", teamId: "t2", title: "Service worker caches lesson assets", dueDate: "2026-12-10", status: "done", evidenceUrl: "https://github.com/pixelforge-lumen/offline-sync/pull/4", needsSignoff: true, signedOff: false },
  { id: "ms8", teamId: "t2", title: "Sync queue with retries", dueDate: "2026-12-24", status: "doing", evidenceUrl: null, needsSignoff: true, signedOff: false },
  { id: "ms9", teamId: "t2", title: "Conflict rules for two devices", dueDate: "2027-01-05", status: "todo", evidenceUrl: null, needsSignoff: false, signedOff: false },
  { id: "ms10", teamId: "t2", title: "E2E test on a throttled network", dueDate: "2027-01-15", status: "todo", evidenceUrl: null, needsSignoff: true, signedOff: false },
];
