/**
 * DELETE /api/account — the legally required registration record is written
 * BEFORE the account is destroyed, and withdrawn if the deletion fails
 * (Codex review, launch round 2).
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
  recordAccountDeletion: vi.fn(),
  withdrawAccountDeletionRecord: vi.fn(),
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

const REG = { email: "a@b.co", name: "A", createdAt: new Date("2026-01-01") };
const calls: string[] = [];

beforeEach(() => {
  vi.clearAllMocks();
  calls.length = 0;
  getAuthUserId.mockResolvedValue("u1");
  signOut.mockResolvedValue({ error: null });
  repo.findRegistrationDetails.mockResolvedValue(REG);
  repo.recordAccountDeletion.mockImplementation(async () => void calls.push("record"));
  repo.deleteUserAccount.mockImplementation(async () => void calls.push("delete"));
  repo.withdrawAccountDeletionRecord.mockImplementation(async () => void calls.push("withdraw"));
  removeBetaInvite.mockResolvedValue(true);
});

describe("DELETE /api/account", () => {
  it("records registration details first, then deletes", async () => {
    const res = await DELETE(req());
    expect(res.status).toBe(200);
    expect(calls).toEqual(["record", "delete"]);
    expect(repo.recordAccountDeletion).toHaveBeenCalledWith("u1", REG);
    expect(removeBetaInvite).toHaveBeenCalledWith("a@b.co");
  });

  it("deletes nothing if the record cannot be written", async () => {
    repo.recordAccountDeletion.mockRejectedValue(new Error("db down"));
    expect((await DELETE(req())).status).toBe(500);
    expect(repo.deleteUserAccount).not.toHaveBeenCalled();
  });

  it("withdraws the record if the deletion fails", async () => {
    repo.deleteUserAccount.mockRejectedValue(new Error("delete failed"));
    expect((await DELETE(req())).status).toBe(500);
    expect(calls).toEqual(["record", "withdraw"]);
  });

  it("a failed tidy-up after deletion still reports success", async () => {
    removeBetaInvite.mockRejectedValue(new Error("x"));
    expect((await DELETE(req())).status).toBe(200);
  });

  it("an account that never onboarded is recorded from its login details", async () => {
    repo.findRegistrationDetails.mockResolvedValue(null);
    getUser.mockResolvedValue({
      data: { user: { email: "new@b.co", created_at: "2026-12-01T00:00:00Z", user_metadata: {} } },
    });
    await DELETE(req());
    expect(repo.recordAccountDeletion).toHaveBeenCalledWith("u1", {
      email: "new@b.co",
      name: null,
      createdAt: new Date("2026-12-01T00:00:00Z"),
    });
  });
});
