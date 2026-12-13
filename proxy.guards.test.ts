/**
 * proxy.ts — two launch-audit behaviours:
 *   N5: an /api request naming a different user than the cookies is refused,
 *       and marked so the tab reloads.
 *   Shared plans: /signup?redirect=/s/<slug> remembers where to return.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest, NextResponse } from "next/server";

const updateSession = vi.hoisted(() => vi.fn());
vi.mock("@/lib/supabase/middleware", () => ({ updateSession }));

import { proxy } from "@/proxy";

const signedInAs = (sub: string | null) =>
  updateSession.mockResolvedValue({
    user: sub ? { sub } : null,
    supabaseResponse: NextResponse.next(),
  });

beforeEach(() => vi.clearAllMocks());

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
