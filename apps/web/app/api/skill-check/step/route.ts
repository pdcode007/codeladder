import { route } from "@/lib/server/route";
import { markStepDemo } from "@/lib/server/services/onboarding";

/** Demo only: tick a skill-check step by hand (real mode gets steps from the GitHub webhook). */
export const POST = route(({ user, body }) => markStepDemo(user, String((body as { stepId?: string }).stepId ?? "")), { roles: ["student"] });
