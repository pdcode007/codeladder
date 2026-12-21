import { route } from "@/lib/server/route";
import { listCompanies } from "@/lib/server/services/admin";

export const GET = route(() => listCompanies(), { roles: ["admin"] });
