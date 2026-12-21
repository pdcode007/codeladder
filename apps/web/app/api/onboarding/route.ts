import { route } from "@/lib/server/route";
import { saveOnboarding } from "@/lib/server/services/onboarding";

export const POST = route(({ user, body }) => saveOnboarding(user, body), { roles: ["student"] });
