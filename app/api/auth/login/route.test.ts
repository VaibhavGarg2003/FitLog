/** POST /api/auth/login — guards and honest, non-leaky error messages. */
import { beforeEach, describe, expect, it, vi } from "vitest";

const signInWithPassword = vi.hoisted(() => vi.fn());
const checkAuthLimit = vi.hoisted(() => vi.fn());

vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({ auth: { signInWithPassword } }),
}));
vi.mock("@/lib/middleware/rate-limit", () => ({
  checkAuthLimit,
  retryAfterSeconds: () => 120,
}));

import { POST } from "@/app/api/auth/login/route";

const req = (headers: Record<string, string> = {}) =>
  new Request("https://fitlog.test/api/auth/login", {
    method: "POST",
    headers: { "content-type": "application/json", "sec-fetch-site": "same-origin", ...headers },
    body: JSON.stringify({ email: "a@b.co", password: "pw" }),
  });

beforeEach(() => {
  vi.clearAllMocks();
  checkAuthLimit.mockResolvedValue({ limited: false });
  signInWithPassword.mockResolvedValue({ error: null });
});

describe("POST /api/auth/login", () => {
  it("signs in and returns no tokens", async () => {
    const res = await POST(req({ "x-forwarded-for": "9.9.9.9" }));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
    expect(checkAuthLimit).toHaveBeenCalledWith("login", "9.9.9.9", "a@b.co");
  });

  it("refuses a cross-site login (login CSRF)", async () => {
    expect((await POST(req({ "sec-fetch-site": "cross-site" }))).status).toBe(403);
    expect(signInWithPassword).not.toHaveBeenCalled();
  });

  it("answers 429 with Retry-After when the limit is hit", async () => {
    checkAuthLimit.mockResolvedValue({ limited: true });
    const res = await POST(req());
    expect(res.status).toBe(429);
    expect(res.headers.get("Retry-After")).toBe("120");
    expect(signInWithPassword).not.toHaveBeenCalled();
  });

  it("tells an unconfirmed user so (with a code the form can act on)", async () => {
    signInWithPassword.mockResolvedValue({
      error: { code: "email_not_confirmed", message: "Email not confirmed", status: 400 },
    });
    const res = await POST(req());
    expect(res.status).toBe(401);
    expect((await res.json()).code).toBe("EMAIL_NOT_CONFIRMED");
  });

  it("reports a failed human check separately from a wrong password", async () => {
    signInWithPassword.mockResolvedValue({
      error: { code: "captcha_failed", message: "captcha protection: request disallowed", status: 400 },
    });
    expect((await (await POST(req())).json()).error).toMatch(/Human verification/);

    signInWithPassword.mockResolvedValue({
      error: { code: "invalid_credentials", message: "Invalid login credentials", status: 400 },
    });
    expect((await (await POST(req())).json()).error).toBe("Invalid email or password");
  });
});
