import { route } from "@/lib/server/route";
import { submitSkillCheck } from "@/lib/server/services/onboarding";

export const POST = route(({ user }) => submitSkillCheck(user), { roles: ["student"] });
