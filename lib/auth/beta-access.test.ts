import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const isUserOnboarded = vi.hoisted(() => vi.fn());
const isEmailInvited = vi.hoisted(() => vi.fn());
vi.mock("@/lib/repositories/profile.repository", () => ({ isUserOnboarded }));
vi.mock("@/lib/repositories/beta-invite.repository", () => ({ isEmailInvited }));

import { mayCreateAccount, mayJoin, signupMode } from "./beta-access";

describe("beta access (invite-only signup)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    isUserOnboarded.mockResolvedValue(false);
    isEmailInvited.mockResolvedValue(false);
  });
  afterEach(() => vi.unstubAllEnvs());

  it("defaults to invite-only in production and open in development", () => {
    vi.stubEnv("SIGNUP_MODE", "");
    vi.stubEnv("NODE_ENV", "production");
    expect(signupMode()).toBe("invite");
    vi.stubEnv("NODE_ENV", "development");
    expect(signupMode()).toBe("open");
    vi.stubEnv("SIGNUP_MODE", "INVITE");
    expect(signupMode()).toBe("invite");
  });

  it("invite mode: only invited addresses may create an account", async () => {
    vi.stubEnv("SIGNUP_MODE", "invite");
    expect(await mayCreateAccount("stranger@x.co")).toBe(false);
    isEmailInvited.mockResolvedValue(true);
    expect(await mayCreateAccount("friend@x.co")).toBe(true);
  });

  it("invite mode: existing members always get in, even without an invite", async () => {
    vi.stubEnv("SIGNUP_MODE", "invite");
    isUserOnboarded.mockResolvedValue(true);
    expect(await mayJoin({ id: "u1", email: "old@x.co" })).toBe(true);
    expect(isEmailInvited).not.toHaveBeenCalled();
  });

  it("invite mode: a newcomer without an email is refused", async () => {
    vi.stubEnv("SIGNUP_MODE", "invite");
    expect(await mayJoin({ id: "u2", email: null })).toBe(false);
  });

  it("open mode: everyone may join", async () => {
    vi.stubEnv("SIGNUP_MODE", "open");
    expect(await mayCreateAccount("anyone@x.co")).toBe(true);
    expect(await mayJoin({ id: "u3" })).toBe(true);
  });
});
