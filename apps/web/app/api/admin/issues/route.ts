import { route } from "@/lib/server/route";
import { adminIssues } from "@/lib/server/services/admin";

export const GET = route(() => adminIssues(), { roles: ["admin"] });
