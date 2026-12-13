/** The nightly job's alarms: storage budgets and reports waiting too long. */
import { beforeEach, describe, expect, it, vi } from "vitest";

const chatStorageBytes = vi.hoisted(() => vi.fn());
const openReportBacklog = vi.hoisted(() => vi.fn());
const deleteReviewedReportsBefore = vi.hoisted(() => vi.fn());

vi.mock("@/lib/repositories/chat.repository", () => ({
  chatStorageBytes,
  deleteExpiredWsTickets: vi.fn().mockResolvedValue(0),
  deleteMessagesBefore: vi.fn().mockResolvedValue(0),
}));
vi.mock("@/lib/repositories/social.repository", () => ({
  deleteRequestEventsBefore: vi.fn().mockResolvedValue(0),
  deleteReviewedReportsBefore,
  openReportBacklog,
}));
vi.mock("@/lib/repositories/password-reset.repository", () => ({
  deleteExpiredPasswordResetGrants: vi.fn().mockResolvedValue(0),
}));
vi.mock("@/lib/repositories/nutrition.repository", () => ({
  deleteMealLogRequestsBefore: vi.fn().mockResolvedValue(0),
}));
vi.mock("@/lib/repositories/account.repository", () => ({
  deleteAccountRecordsBefore: vi.fn().mockResolvedValue(0),
}));

import { runChatRetention } from "./chat-retention.service";

const MB = 1024 * 1024;
const NOW = new Date("2026-12-13T12:00:00Z");

beforeEach(() => {
  vi.clearAllMocks();
  chatStorageBytes.mockResolvedValue({ chat: 1 * MB, database: 20 * MB });
  openReportBacklog.mockResolvedValue({ count: 0, oldest: null });
  deleteReviewedReportsBefore.mockResolvedValue(0);
});

describe("runChatRetention", () => {
  it("is quiet when storage is small and no report waits", async () => {
    const result = await runChatRetention(NOW);
    expect(result.overBudget).toBe(false);
    expect(result.reportsOverdue).toBe(false);
  });

  it("alarms when the WHOLE database nears the free limit, not only chat", async () => {
    chatStorageBytes.mockResolvedValue({ chat: 1 * MB, database: 450 * MB });
    expect((await runChatRetention(NOW)).overBudget).toBe(true);
  });

  it("alarms when a report has waited more than 24 hours", async () => {
    openReportBacklog.mockResolvedValue({ count: 1, oldest: new Date("2026-12-12T11:00:00Z") });
    const result = await runChatRetention(NOW);
    expect(result.reportsOverdue).toBe(true);
    expect(result.openReports).toBe(1);
  });

  it("does not alarm for a report a few hours old", async () => {
    openReportBacklog.mockResolvedValue({ count: 1, oldest: new Date("2026-12-13T08:00:00Z") });
    expect((await runChatRetention(NOW)).reportsOverdue).toBe(false);
  });

  it("deletes only REVIEWED reports, 180 days after review", async () => {
    await runChatRetention(NOW);
    const cutoff = deleteReviewedReportsBefore.mock.calls[0][0] as Date;
    expect(cutoff.toISOString()).toBe("2026-06-16T12:00:00.000Z");
  });
});
