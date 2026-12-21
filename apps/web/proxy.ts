import { NextResponse, type NextRequest } from "next/server";

const ROLE_COOKIE = "cl-role";
const SESSION_COOKIES = ["authjs.session-token", "__Secure-authjs.session-token"];
const useMocks = !["0", "false", "no", "off"].includes((process.env.USE_MOCKS ?? "true").toLowerCase());

function areaOf(pathname: string): "student" | "company" | "mentor" | "admin" | null {
  const first = pathname.split("/")[1];
  if (first === "onboarding") return "student";
  return first === "student" || first === "company" || first === "mentor" || first === "admin" ? first : null;
}

/**
 * Runs before app pages.
 * - Mock mode: keeps the demo role cookie in step with the URL, so a link to /company/... shows
 *   the company view (and its API calls run as the demo company).
 * - Real mode: signed-out visitors to app pages go to the landing page to sign in. Role checks
 *   happen on every API call (403), so a student who opens /company sees a friendly "not allowed" state.
 */
export function proxy(req: NextRequest) {
  const area = areaOf(req.nextUrl.pathname);
  if (!area) return NextResponse.next();

  if (useMocks) {
    const res = NextResponse.next();
    const role = area === "admin" ? "admin" : area;
    if (req.cookies.get(ROLE_COOKIE)?.value !== role) {
      res.cookies.set(ROLE_COOKIE, role, { path: "/", sameSite: "lax", maxAge: 60 * 60 * 24 * 30 });
    }
    return res;
  }

  const signedIn = SESSION_COOKIES.some((c) => req.cookies.has(c));
  if (!signedIn) {
    const url = new URL("/", req.url);
    url.searchParams.set("signin", "1");
    url.searchParams.set("next", req.nextUrl.pathname);
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/onboarding/:path*", "/student/:path*", "/company/:path*", "/mentor/:path*", "/admin/:path*"],
};
