/**
 * POST /api/auth/password — the current-password check carries the
 * Turnstile token (launch audit C5) and a wrong password, a failed human
 * check and a rate limit each get their own answer.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

const getUser = vi.hoisted(() => vi.fn());
const bareSignIn = vi.hoisted(() => vi.fn());
const bareSignOut = vi.hoisted(() => vi.fn());
const userHasPassword = vi.hoisted(() => vi.fn());
const applyNewPassword = vi.hoisted(() => vi.fn());
const checkAuthLimit = vi.hoisted(() => vi.fn());

vi.mock("@/lib/supabase/server", () => ({ createClient: async () => ({ auth: { getUser } }) }));
vi.mock("@supabase/supabase-js", () => ({
  createClient: () => ({ auth: { signInWithPassword: bareSignIn, signOut: bareSignOut } }),
}));
vi.mock("@/lib/repositories/auth.repository", () => ({ userHasPassword }));
vi.mock("@/lib/auth/apply-new-password", () => ({ applyNewPassword }));
vi.mock("@/lib/middleware/rate-limit", () => ({ checkAuthLimit, retryAfterSeconds: () => 60 }));

import { POST } from "@/app/api/auth/password/route";

const req = (body: unknown) =>
  new Request("https://fitlog.test/api/auth/password", {
    method: "POST",
    headers: { "content-type": "application/json", "sec-fetch-site": "same-origin" },
    body: JSON.stringify(body),
  });

const CHANGE = { currentPassword: "old one", password: "a brand new passphrase", captchaToken: "tok" };

beforeEach(() => {
  vi.clearAllMocks();
  getUser.mockResolvedValue({ data: { user: { id: "u1", email: "a@b.co" } } });
  userHasPassword.mockResolvedValue(true);
  checkAuthLimit.mockResolvedValue({ limited: false });
  bareSignIn.mockResolvedValue({ error: null });
  bareSignOut.mockResolvedValue({ error: null });
  applyNewPassword.mockResolvedValue({ ok: true });
});

describe("POST /api/auth/password (change)", () => {
  it("forwards the Turnstile token to the current-password check", async () => {
    expect((await POST(req(CHANGE))).status).toBe(200);
    expect(bareSignIn).toHaveBeenCalledWith({
      email: "a@b.co",
      password: "old one",
      options: { captchaToken: "tok" },
    });
    // The throwaway session from the check is closed straight away.
    expect(bareSignOut).toHaveBeenCalledWith({ scope: "local" });
    // And Supabase gets the current password too, to enforce it itself.
    expect(applyNewPassword).toHaveBeenCalledWith(expect.anything(), "a brand new passphrase", "old one");
  });

  it("a failed human check is not reported as a wrong password", async () => {
    bareSignIn.mockResolvedValue({ error: { code: "captcha_failed", message: "captcha", status: 400 } });
    const res = await POST(req(CHANGE));
    expect(res.status).toBe(400);
    expect((await res.json()).error).toMatch(/Human verification/);
    expect(applyNewPassword).not.toHaveBeenCalled();
  });

  it("a wrong current password is 403", async () => {
    bareSignIn.mockResolvedValue({ error: { code: "invalid_credentials", message: "x", status: 400 } });
    const res = await POST(req(CHANGE));
    expect(res.status).toBe(403);
    expect((await res.json()).error).toBe("Current password is incorrect.");
  });

  it("requires the current password when one exists", async () => {
    const res = await POST(req({ password: "a brand new passphrase" }));
    expect((await res.json()).code).toBe("CURRENT_REQUIRED");
  });

  it("adds a first password (Google-only account) without a current one", async () => {
    userHasPassword.mockResolvedValue(false);
    expect((await POST(req({ password: "a brand new passphrase" }))).status).toBe(200);
    expect(bareSignIn).not.toHaveBeenCalled();
  });

  it("rate-limits password guesses", async () => {
    checkAuthLimit.mockResolvedValue({ limited: true });
    expect((await POST(req(CHANGE))).status).toBe(429);
    expect(bareSignIn).not.toHaveBeenCalled();
  });
});
