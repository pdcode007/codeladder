import { FEATURE_FLAGS, type FeatureFlag } from "@codeladder/types";
import { badRequest } from "@/lib/server/errors";
import { getFlags, setFlag } from "@/lib/server/flags";
import { route } from "@/lib/server/route";

export const GET = route(() => getFlags(), { roles: ["admin"] });
export const PATCH = route(({ body }) => {
  const b = body as { key?: string; enabled?: boolean };
  if (!b.key || !(FEATURE_FLAGS as readonly string[]).includes(b.key) || typeof b.enabled !== "boolean") throw badRequest("Send { key, enabled }.");
  return setFlag(b.key as FeatureFlag, b.enabled);
}, { roles: ["admin"] });
