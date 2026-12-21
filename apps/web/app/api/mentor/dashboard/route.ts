import { route } from "@/lib/server/route";
import { mentorDashboard } from "@/lib/server/services/teams";

export const GET = route(({ user }) => mentorDashboard(user), { roles: ["mentor"] });
