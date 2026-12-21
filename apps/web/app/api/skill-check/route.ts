import { route } from "@/lib/server/route";
import { getSkillCheck } from "@/lib/server/services/onboarding";

export const GET = route(({ user }) => getSkillCheck(user), { roles: ["student"] });
