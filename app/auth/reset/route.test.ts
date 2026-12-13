/**
 * GET /auth/reset — only a genuine password-reset link may create a reset
 * grant (Codex review, launch round 1: any PKCE code used to be accepted).
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

const exchangeCodeForSession = vi.hoisted(() => vi.fn());
const verifyOtp = vi.hoisted(() => vi.fn());
const getUser = vi.hoisted(() => vi.fn());
const signOut = vi.hoisted(() => vi.fn());
const createPasswordResetGrant = vi.hoisted(() => vi.fn());

vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({ auth: { exchangeCodeForSession, verifyOtp, getUser, signOut } }),
}));
vi.mock("@/lib/repositories/password-reset.repository", () => ({
  createPasswordResetGrant,
  RESET_GRANT_TTL_MS: 900_000,
}));

import { GET } from "@/app/auth/reset/route";

const at = (query: string) => GET(new Request(`https://fitlog.test/auth/reset?${query}`));

beforeEach(() => {
  vi.clearAllMocks();
  getUser.mockResolvedValue({ data: { user: { id: "u1" } } });
  createPasswordResetGrant.mockResolvedValue("grant-token");
});

describe("GET /auth/reset", () => {
  it("a recovery token_hash link grants one reset and opens the form", async () => {
    verifyOtp.mockResolvedValue({ error: null });
    const res = await at("token_hash=abc&type=recovery");
    expect(res.headers.get("location")).toBe("https://fitlog.test/reset-password");
    expect(res.headers.get("set-cookie")).toMatch(/fitlog_pw_reset=grant-token/);
    expect(res.headers.get("set-cookie")).toMatch(/Path=\/api\/auth\/password/);
  });

  it("a PKCE code from a reset request is accepted", async () => {
    exchangeCodeForSession.mockResolvedValue({ data: { redirectType: "recovery" }, error: null });
    const res = await at("code=xyz");
    expect(res.headers.get("location")).toBe("https://fitlog.test/reset-password");
    expect(createPasswordResetGrant).toHaveBeenCalledWith("u1");
  });

  it("a PKCE code that is NOT from a reset request grants nothing and is signed out", async () => {
    exchangeCodeForSession.mockResolvedValue({ data: { redirectType: null }, error: null });
    const res = await at("code=login-code");
    expect(res.headers.get("location")).toBe("https://fitlog.test/forgot-password?error=link_expired");
    expect(createPasswordResetGrant).not.toHaveBeenCalled();
    expect(signOut).toHaveBeenCalledWith({ scope: "local" });
  });

  it("a token_hash of another type grants nothing", async () => {
    const res = await at("token_hash=abc&type=magiclink");
    expect(res.headers.get("location")).toMatch(/link_expired/);
    expect(verifyOtp).not.toHaveBeenCalled();
  });
});
