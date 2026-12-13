/**
 * proxy.ts — two launch-audit behaviours:
 *   N5: an /api request naming a different user than the cookies is refused,
 *       and marked so the tab reloads.
 *   Shared plans: /signup?redirect=/s/<slug> remembers where to return.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest, NextResponse } from "next/server";

const updateSession = vi.hoisted(() => vi.fn());
const isMember = vi.hoisted(() => vi.fn());
vi.mock("@/lib/supabase/middleware", () => ({ updateSession }));
vi.mock("@/lib/repositories/profile.repository", () => ({ isUserOnboarded: isMember }));

import { proxy } from "@/proxy";

const signedInAs = (sub: string | null) =>
  updateSession.mockResolvedValue({
    user: sub ? { sub } : null,
    supabaseResponse: NextResponse.next(),
  });

beforeEach(() => {
  vi.clearAllMocks();
  isMember.mockResolvedValue(true);
});

describe("proxy: a tab may only act as its own account", () => {
  it("refuses an API call whose expected user is not the signed-in one", async () => {
    signedInAs("user-b");
    const res = await proxy(
      new NextRequest("https://fitlog.test/api/nutrition/log", {
        method: "POST",
        headers: { "x-fitlog-expected-user": "user-a" },
      })
    );
    expect(res.status).toBe(401);
    expect(res.headers.get("x-fitlog-account-changed")).toBe("1");
  });

  it("lets a matching (or header-less) request through", async () => {
    signedInAs("user-a");
    const matching = await proxy(
      new NextRequest("https://fitlog.test/api/nutrition/log", {
        headers: { "x-fitlog-expected-user": "user-a" },
      })
    );
    expect(matching.status).toBe(200);
    const noHeader = await proxy(new NextRequest("https://fitlog.test/api/nutrition/log"));
    expect(noHeader.status).toBe(200);
  });
});

describe("proxy: remembering a shared plan through signup", () => {
  it("stores /s/<slug> from /signup?redirect=", async () => {
    signedInAs(null);
    const res = await proxy(new NextRequest("https://fitlog.test/signup?redirect=/s/AbCdEfGh123"));
    expect(res.cookies.get("fitlog_pending_invite")?.value).toBe("/s/AbCdEfGh123");
  });

  it("ignores a redirect that is not an invite or shared plan", async () => {
    signedInAs(null);
    const res = await proxy(new NextRequest("https://fitlog.test/signup?redirect=/dashboard"));
    expect(res.cookies.get("fitlog_pending_invite")).toBeUndefined();
  });
});

describe("proxy: business APIs are for members (finished onboarding)", () => {
  it("refuses a signed-in non-member on a business API", async () => {
    signedInAs("bare-supabase-user");
    isMember.mockResolvedValue(false);
    const res = await proxy(new NextRequest("https://fitlog.test/api/ai/parse-workout", { method: "POST" }));
    expect(res.status).toBe(403);
    expect((await res.json()).code).toBe("NOT_A_MEMBER");
  });

  it("still lets a non-member onboard, sign out, or delete the account", async () => {
    signedInAs("newcomer");
    isMember.mockResolvedValue(false);
    for (const path of ["/api/onboarding", "/api/auth/logout", "/api/account"]) {
      const res = await proxy(new NextRequest(`https://fitlog.test${path}`, { method: "POST" }));
      expect(res.status, path).toBe(200);
    }
  });
});

describe("proxy: maintenance mode", () => {
  it("answers 503 to every API call (reads too) and shows the maintenance page", async () => {
    vi.stubEnv("MAINTENANCE_MODE", "true");
    try {
      signedInAs("user-a");
      const write = await proxy(new NextRequest("https://fitlog.test/api/nutrition/log", { method: "POST" }));
      expect(write.status).toBe(503);
      const read = await proxy(new NextRequest("https://fitlog.test/api/nutrition/daily"));
      expect(read.status).toBe(503);
      const resetLink = await proxy(new NextRequest("https://fitlog.test/auth/reset?token_hash=x&type=recovery"));
      expect(resetLink.status).toBe(503);
      expect(resetLink.headers.get("retry-after")).toBe("600");
      expect(await resetLink.text()).toContain("under maintenance");
      const health = await proxy(new NextRequest("https://fitlog.test/api/health"));
      expect(health.status).toBe(200);
      const home = await proxy(new NextRequest("https://fitlog.test/"));
      expect(home.status).toBe(200);
    } finally {
      vi.unstubAllEnvs();
    }
  });
});
