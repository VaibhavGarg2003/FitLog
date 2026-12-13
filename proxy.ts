/**
 * Next.js Proxy — Auth Guard + Session Refresh
 * ═════════════════════════════════════════════
 *
 * NEXT.JS 16 CHANGE: "middleware" was renamed to "proxy"
 * ─────────────────────────────────────────────────────
 * In Next.js 16, the `middleware.ts` file convention was renamed
 * to `proxy.ts` and the exported function is now `proxy()`.
 *
 * Why? The term "middleware" was confused with Express.js middleware.
 * "Proxy" better describes what it does: it sits BETWEEN the user
 * and your app, intercepting requests before pages render.
 *
 * THIS FILE MUST BE AT THE PROJECT ROOT (next to package.json).
 *
 * WHAT HAPPENS ON EVERY REQUEST:
 * ──────────────────────────────
 * 1. User visits any URL (e.g., /dashboard)
 * 2. This proxy runs BEFORE the page renders
 * 3. It checks: is the user logged in?
 * 4. Decision:
 *    - Not logged in + visiting /dashboard? → Redirect to /login
 *    - Logged in + visiting /login? → Redirect to /onboarding
 *      (onboarding page sends already-complete users to /dashboard)
 *    - Otherwise → Let the request through
 *
 * Onboarding completeness (is_onboarded) cannot be checked here — Edge has
 * no Prisma. App routes under (app)/layout redirect incomplete users to
 * /onboarding; the landing page also hides app nav for those users.
 */
import { type NextRequest, NextResponse } from "next/server";
import { updateSession } from "@/lib/supabase/middleware";
import { apiNeedsMembership, isMember } from "@/lib/auth/member";
import { MAINTENANCE_HTML } from "@/lib/maintenance-page";
import {
  ACCOUNT_CHANGED_HEADER,
  isExpectedUserMismatch,
} from "@/lib/utils/expected-user";
import {
  PENDING_INVITE_COOKIE,
  PENDING_INVITE_MAX_AGE,
  isInvitePath,
  isReturnPath,
} from "@/lib/utils/pending-invite";

const MAINTENANCE_OPEN_PAGES = ["/", "/privacy", "/terms"];

/** The maintenance answer for this request, or null when it may go ahead. */
function maintenanceResponse(pathname: string): NextResponse | null {
  if (process.env.MAINTENANCE_MODE !== "true") return null;
  if (pathname === "/api/health" || MAINTENANCE_OPEN_PAGES.includes(pathname)) return null;
  if (pathname.startsWith("/api/")) {
    return NextResponse.json(
      { error: "FitLog is under maintenance. Please try again shortly." },
      { status: 503, headers: { "Retry-After": "600" } }
    );
  }
  return new NextResponse(MAINTENANCE_HTML, {
    status: 503,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Retry-After": "600",
      "Cache-Control": "no-store",
    },
  });
}

// Routes that require authentication
const PROTECTED_ROUTES = [
  "/dashboard",
  "/workout",
  "/nutrition",
  "/progress",
  "/settings",
  "/onboarding",
  "/chat",
  "/buddies",
  "/admin",
  // Reached signed in, straight from a reset email link (/auth/reset).
  "/reset-password",
];

// Routes that logged-in users should NOT see.
// Send them to /onboarding (not /dashboard): incomplete users land on the
// wizard; already-onboarded users are bounced to /dashboard by onboarding/page.
// Edge proxy cannot query Prisma for is_onboarded, so this path is safe for both.
const AUTH_ROUTES = ["/login", "/signup", "/confirmed"];

export async function proxy(request: NextRequest) {
  // Step 1: Refresh session tokens (prevents silent logout)
  const { user, supabaseResponse } = await updateSession(request);

  const { pathname } = request.nextUrl;

  // Step 2: Check if this is a protected route
  const isProtectedRoute = PROTECTED_ROUTES.some((route) =>
    pathname.startsWith(route)
  );

  const isAuthRoute = AUTH_ROUTES.some((route) =>
    pathname.startsWith(route)
  );

  // A buddy invite or shared plan must survive signup → onboarding
  // (lib/utils/pending-invite): remember it when an invite page is opened, or
  // when signup/login is opened with ?redirect=<invite or shared plan>.
  const redirectParam = request.nextUrl.searchParams.get("redirect") ?? "";
  const returnPath = isInvitePath(pathname)
    ? pathname
    : (pathname === "/signup" || pathname === "/login") && isReturnPath(redirectParam)
      ? redirectParam
      : null;

  const rememberInvite = (response: NextResponse) => {
    if (returnPath) {
      response.cookies.set(PENDING_INVITE_COOKIE, returnPath, {
        path: "/",
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        maxAge: PENDING_INVITE_MAX_AGE,
      });
    }
    return response;
  };

  // Step 2b: Maintenance mode (MAINTENANCE_MODE=true on Vercel) — while the
  // database is being restored, nothing may touch it. Every API call answers
  // 503 and every signed-in page shows /maintenance. Reads are included on
  // purpose: some reads write (opening a reset link creates a grant, starting
  // a page can reap sessions). Only the public pages and the health check
  // stay up. (docs/BACKUP_AND_RESTORE.md)
  const maintenance = maintenanceResponse(pathname);
  if (maintenance) return maintenance;

  // Step 3a: A tab may only act as the account it was opened for
  // (lib/utils/expected-user.ts). Checked here once for every API route.
  if (
    pathname.startsWith("/api/") &&
    user &&
    isExpectedUserMismatch(request.headers, user.sub)
  ) {
    return NextResponse.json(
      { error: "Signed in as a different user" },
      { status: 401, headers: { [ACCOUNT_CHANGED_HEADER]: "1" } }
    );
  }

  // Step 3b: Business APIs are for members only — people who finished
  // onboarding (invite, 18+, consent). A bare Supabase account is not enough
  // (lib/auth/member.ts).
  if (
    pathname.startsWith("/api/") &&
    user?.sub &&
    apiNeedsMembership(pathname) &&
    !(await isMember(user.sub))
  ) {
    return NextResponse.json(
      { code: "NOT_A_MEMBER", error: "Finish setting up your FitLog account first." },
      { status: 403 }
    );
  }

  // Step 3c: Page auth rules
  if (isProtectedRoute && !user) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.searchParams.set("redirect", pathname);
    return rememberInvite(NextResponse.redirect(url));
  }

  if (isAuthRoute && user) {
    const url = request.nextUrl.clone();
    url.pathname = "/onboarding";
    return NextResponse.redirect(url);
  }

  // Step 4: Let the request through with refreshed cookies
  return rememberInvite(supabaseResponse);
}

// WHICH ROUTES TRIGGER THIS PROXY:
// PWA files (service worker, offline page, manifest, icons) are public and
// static — skipping them avoids a session-refresh round trip on every service
// worker update check and manifest fetch.
export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|sw\\.js|offline\\.html|manifest\\.webmanifest|icons/|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
