import { getFlags } from "@/lib/server/flags";
import { route } from "@/lib/server/route";

export const GET = route(() => getFlags(), { public: true });
