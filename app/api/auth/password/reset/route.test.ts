/**
 * POST /api/auth/password/reset — a new password WITHOUT the old one is only
 * allowed once, with a fresh grant from a reset email link.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

const getUser = vi.hoisted(() => vi.fn());
const applyNewPassword = vi.hoisted(() => vi.fn());
const spendPasswordResetGrant = vi.hoisted(() => vi.fn());
const restorePasswordResetGrant = vi.hoisted(() => vi.fn());
const cookieGet = vi.hoisted(() => vi.fn());
const cookieSet = vi.hoisted(() => vi.fn());

vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({ auth: { getUser } }),
}));
vi.mock("@/lib/auth/apply-new-password", () => ({ applyNewPassword }));
vi.mock("@/lib/repositories/password-reset.repository", () => ({
  spendPasswordResetGrant,
  restorePasswordResetGrant,
  RESET_GRANT_TTL_MS: 900_000,
}));
vi.mock("next/headers", () => ({
  cookies: async () => ({ get: cookieGet, set: cookieSet }),
}));

import { POST } from "@/app/api/auth/password/reset/route";

const req = (body: unknown) =>
  new Request("https://fitlog.test/api/auth/password/reset", {
    method: "POST",
    headers: { "content-type": "application/json", "sec-fetch-site": "same-origin" },
    body: JSON.stringify(body),
  });

const GOOD = { password: "a long enough passphrase" };

beforeEach(() => {
  vi.clearAllMocks();
  getUser.mockResolvedValue({ data: { user: { id: "u1" } } });
  cookieGet.mockReturnValue({ value: "grant-token" });
  spendPasswordResetGrant.mockResolvedValue(true);
  applyNewPassword.mockResolvedValue({ ok: true });
});

describe("POST /api/auth/password/reset", () => {
  it("sets the password with a valid grant and clears the grant cookie", async () => {
    const res = await POST(req(GOOD));
    expect(res.status).toBe(200);
    expect(spendPasswordResetGrant).toHaveBeenCalledWith("u1", "grant-token");
    expect(applyNewPassword).toHaveBeenCalled();
    expect(cookieSet).toHaveBeenCalledWith("fitlog_pw_reset", "", expect.objectContaining({ maxAge: 0 }));
  });

  it("refuses a signed-in session that has no grant (stolen-cookie case)", async () => {
    cookieGet.mockReturnValue(undefined);
    const res = await POST(req(GOOD));
    expect(res.status).toBe(403);
    expect((await res.json()).code).toBe("RESET_EXPIRED");
    expect(applyNewPassword).not.toHaveBeenCalled();
  });

  it("refuses a used or expired grant", async () => {
    spendPasswordResetGrant.mockResolvedValue(false);
    expect((await POST(req(GOOD))).status).toBe(403);
    expect(applyNewPassword).not.toHaveBeenCalled();
  });

  it("gives the grant back when Supabase rejects the new password", async () => {
    applyNewPassword.mockResolvedValue({ ok: false, status: 400, error: "used before" });
    const res = await POST(req(GOOD));
    expect(res.status).toBe(400);
    expect(restorePasswordResetGrant).toHaveBeenCalledWith("u1", "grant-token");
  });

  it("enforces the password policy before touching the grant", async () => {
    expect((await POST(req({ password: "short" }))).status).toBe(400);
    expect(spendPasswordResetGrant).not.toHaveBeenCalled();
  });

  it("requires a signed-in session", async () => {
    getUser.mockResolvedValue({ data: { user: null } });
    expect((await POST(req(GOOD))).status).toBe(401);
  });
});
