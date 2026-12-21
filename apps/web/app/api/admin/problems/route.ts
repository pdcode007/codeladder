import { route } from "@/lib/server/route";
import { adminProblems } from "@/lib/server/services/admin";

export const GET = route(() => adminProblems(), { roles: ["admin"] });
