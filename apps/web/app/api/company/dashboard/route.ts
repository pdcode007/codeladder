import { route } from "@/lib/server/route";
import { companyDashboard } from "@/lib/server/services/teams";

export const GET = route(({ user }) => companyDashboard(user), { roles: ["company"] });
