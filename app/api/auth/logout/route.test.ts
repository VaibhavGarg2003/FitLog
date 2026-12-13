/** POST /api/auth/logout — always signs this device out, and says honestly whether the server did too. */
import { beforeEach, describe, expect, it, vi } from "vitest";

const signOut = vi.hoisted(() => vi.fn());
const cookieSet = vi.hoisted(() => vi.fn());
const getAll = vi.hoisted(() => vi.fn());

vi.mock("@/lib/supabase/server", () => ({ createClient: async () => ({ auth: { signOut } }) }));
vi.mock("next/headers", () => ({ cookies: async () => ({ getAll, set: cookieSet }) }));

import { POST } from "@/app/api/auth/logout/route";

const req = (site = "same-origin") =>
  new Request("https://fitlog.test/api/auth/logout", { method: "POST", headers: { "sec-fetch-site": site } });

beforeEach(() => {
  vi.clearAllMocks();
  getAll.mockReturnValue([{ name: "sb-ref-auth-token" }, { name: "theme" }]);
});

describe("POST /api/auth/logout", () => {
  it("reports revoked: true when Supabase ended the session", async () => {
    signOut.mockResolvedValue({ error: null });
    expect(await (await POST(req())).json()).toEqual({ ok: true, revoked: true });
    expect(cookieSet).not.toHaveBeenCalled();
  });

  it("clears Supabase cookies itself when the server call fails", async () => {
    signOut.mockResolvedValue({ error: { status: 500, code: "unexpected_failure" } });
    expect(await (await POST(req())).json()).toEqual({ ok: true, revoked: false });
    expect(cookieSet).toHaveBeenCalledTimes(1);
    expect(cookieSet).toHaveBeenCalledWith("sb-ref-auth-token", "", expect.objectContaining({ maxAge: 0 }));
  });

  it("refuses cross-site logout", async () => {
    expect((await POST(req("cross-site"))).status).toBe(403);
    expect(signOut).not.toHaveBeenCalled();
  });
});
