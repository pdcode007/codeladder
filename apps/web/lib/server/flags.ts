import { FEATURE_FLAGS, type FeatureFlag, type FeatureFlags } from "@codeladder/types";
import { env } from "./env";
import { db } from "./prisma";

/** H8 defaults: Must features on; Should/Could features on too, but each can be switched off in /admin. */
export const DEFAULT_FLAGS: FeatureFlags = {
  replay: true,
  liveIssues: true,
  explainBack: true,
  teamFormation: true,
  mentorMatching: true,
  milestones: true,
  weeklySummary: true,
  notifications: true,
};

const memory = globalThis as unknown as { __flags?: Partial<FeatureFlags> };

export async function getFlags(): Promise<FeatureFlags> {
  const flags = { ...DEFAULT_FLAGS };
  // FEATURE_FLAGS_OFF=teamFormation,weeklySummary turns features off from the environment.
  for (const key of (process.env.FEATURE_FLAGS_OFF ?? "").split(",").map((s) => s.trim())) {
    if ((FEATURE_FLAGS as readonly string[]).includes(key)) flags[key as FeatureFlag] = false;
  }
  if (env.useMocks) return { ...flags, ...memory.__flags };
  try {
    const rows = await db().featureFlag.findMany();
    for (const r of rows) if ((FEATURE_FLAGS as readonly string[]).includes(r.key)) flags[r.key as FeatureFlag] = r.enabled;
  } catch {
    // DB down: fall back to defaults so the app still renders.
  }
  return flags;
}

export async function setFlag(key: FeatureFlag, enabled: boolean): Promise<FeatureFlags> {
  if (env.useMocks) {
    memory.__flags = { ...memory.__flags, [key]: enabled };
  } else {
    await db().featureFlag.upsert({ where: { key }, create: { key, enabled }, update: { enabled } });
  }
  return getFlags();
}

/** Throws 404 when a feature is switched off in /admin (H8), so hidden features stay hidden. */
export async function requireFlag(key: FeatureFlag): Promise<void> {
  const flags = await getFlags();
  if (!flags[key]) {
    const { HttpError } = await import("./errors");
    throw new HttpError(404, "feature_off", "This feature is switched off right now.");
  }
}
