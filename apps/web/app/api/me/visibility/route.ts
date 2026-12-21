import type { VisibilitySettings } from "@codeladder/types";
import { route } from "@/lib/server/route";
import { updateVisibility } from "@/lib/server/services/student";

export const PATCH = route(({ user, body }) => updateVisibility(user, body as Partial<VisibilitySettings>), { roles: ["student"] });
