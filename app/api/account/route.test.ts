/**
 * DELETE /api/account — the account and its legally required registration
 * record are handled in ONE database transaction by
 * private.delete_user_account (db/roles/007), so the route must never write,
 * withdraw or depend on that record itself (Codex review, launch round 3).
 * Tidying after the deletion must not turn success into an error.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const getAuthUserId = vi.hoisted(() => vi.fn());
const getUser = vi.hoisted(() => vi.fn());
const signOut = vi.hoisted(() => vi.fn());
const repo = vi.hoisted(() => ({
  deleteUserAccount: vi.fn(),
  findRegistrationDetails: vi.fn(),
  isAccountDeletionProvisioned: vi.fn(),
}));
const removeBetaInvite = vi.hoisted(() => vi.fn());

vi.mock("@/lib/supabase/server", () => ({
  getAuthUserId,
  createClient: async () => ({ auth: { getUser, signOut } }),
}));
vi.mock("@/lib/repositories/account.repository", () => repo);
vi.mock("@/lib/repositories/beta-invite.repository", () => ({ removeBetaInvite }));

import { DELETE } from "@/app/api/account/route";

const req = () =>
  new NextRequest("https://fitlog.test/api/account", {
    method: "DELETE",
    body: JSON.stringify({ confirm: "DELETE" }),
  });

beforeEach(() => {
  vi.clearAllMocks();
  getAuthUserId.mockResolvedValue("u1");
  signOut.mockResolvedValue({ error: null });
  repo.findRegistrationDetails.mockResolvedValue({ email: "a@b.co", name: "A", createdAt: new Date() });
  repo.deleteUserAccount.mockResolvedValue(true);
  removeBetaInvite.mockResolvedValue(true);
});

describe("DELETE /api/account", () => {
  it("deletes through the single-transaction database function, then tidies the invite", async () => {
    const res = await DELETE(req());
    expect(res.status).toBe(200);
    expect(repo.deleteUserAccount).toHaveBeenCalledWith("u1");
    expect(removeBetaInvite).toHaveBeenCalledWith("a@b.co");
  });

  it("a failed deletion is an error and nothing is tidied", async () => {
    repo.deleteUserAccount.mockRejectedValue(new Error("delete failed"));
    expect((await DELETE(req())).status).toBe(500);
    expect(removeBetaInvite).not.toHaveBeenCalled();
  });

  it("a failed tidy-up after deletion still reports success", async () => {
    removeBetaInvite.mockRejectedValue(new Error("x"));
    expect((await DELETE(req())).status).toBe(200);
  });

  it("never-onboarded accounts: the email comes from the login; a lookup error does not block deletion", async () => {
    repo.findRegistrationDetails.mockResolvedValue(null);
    getUser.mockResolvedValue({ data: { user: { email: "new@b.co" } } });
    await DELETE(req());
    expect(removeBetaInvite).toHaveBeenCalledWith("new@b.co");

    getUser.mockRejectedValue(new Error("auth down"));
    expect((await DELETE(req())).status).toBe(200);
    expect(repo.deleteUserAccount).toHaveBeenCalledTimes(2);
  });
});
