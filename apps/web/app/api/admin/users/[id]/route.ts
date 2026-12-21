import type { Role } from "@codeladder/types";
import { route } from "@/lib/server/route";
import { setUserRole } from "@/lib/server/services/admin";

export const PATCH = route<{ id: string }>(({ params, body }) => {
  const b = body as { role: Role; companyId?: string };
  return setUserRole(params.id, b.role, b.companyId);
}, { roles: ["admin"] });
