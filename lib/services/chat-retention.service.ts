/**
 * Nightly retention + health check
 * ════════════════════════════════
 *
 * Once a day a GitHub Actions cron (.github/workflows/chat-retention.yml)
 * calls POST /api/chat/retention, which deletes:
 *
 *   messages              older than 90 days  (bounded batches — never one
 *                                              giant DELETE holding locks)
 *   user_reports          REVIEWED more than 180 days ago. OPEN reports are
 *                                              never deleted: a report nobody
 *                                              has read must not expire unseen.
 *   buddy_request_events  older than 2 days   (the quota only looks back 1)
 *   chat_ws_tickets       expired over 1 hour ago
 *   password_reset_grants expired over 1 hour ago
 *   meal_log_requests     older than 2 days   (only needed for retries)
 *   account_deletion_records  older than 180 days (kept by law: IT Rules
 *                                              3(1)(h); Privacy Policy §6)
 *
 * and reports three things the workflow turns into a failed run (GitHub then
 * emails the owner):
 *
 *   overBudget         chat tables over CHAT_STORAGE_BUDGET_MB (default 150),
 *                      OR the whole database over DATABASE_BUDGET_MB (default
 *                      400). Supabase's free plan has 500 MB for EVERYTHING,
 *                      so fitness data growing counts as much as chat does.
 *   reportsOverdue     an OPEN report older than 24 hours — the time limit for
 *                      acknowledging a complaint (Terms §13).
 *
 * Read markers are message ids, so deleting old messages never moves them.
 * A run that is cut short just continues the next night.
 */

import {
  chatStorageBytes,
  deleteExpiredWsTickets,
  deleteMessagesBefore,
} from "@/lib/repositories/chat.repository";
import {
  deleteRequestEventsBefore,
  deleteReviewedReportsBefore,
  openReportBacklog,
} from "@/lib/repositories/social.repository";
import { deleteExpiredPasswordResetGrants } from "@/lib/repositories/password-reset.repository";
import { deleteMealLogRequestsBefore } from "@/lib/repositories/nutrition.repository";
import { deleteAccountRecordsBefore } from "@/lib/repositories/account.repository";
import {
  ACCOUNT_RECORD_RETENTION_DAYS,
  CHAT_MESSAGE_RETENTION_DAYS,
  CHAT_REPORT_RETENTION_DAYS,
} from "@/lib/legal/config";

// The numbers come from lib/legal/config.ts because the Privacy Policy prints
// them: what users are told and what this job does are the same constants.
export const MESSAGE_RETENTION_DAYS = CHAT_MESSAGE_RETENTION_DAYS;
export const REPORT_RETENTION_DAYS = CHAT_REPORT_RETENTION_DAYS;
const REQUEST_EVENT_RETENTION_DAYS = 2;
const REPORT_ACKNOWLEDGE_HOURS = 24;
const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;
const BATCH_SIZE = 1000;
const MAX_BATCHES = 50;

export interface RetentionResult {
  deleted: {
    messages: number;
    reports: number;
    requestEvents: number;
    tickets: number;
    resetGrants: number;
    mealRequests: number;
    accountRecords: number;
  };
  /** True when more old messages remain (batch limit reached) — the next run continues. */
  incomplete: boolean;
  chatBytes: number;
  databaseBytes: number;
  budgetBytes: number;
  databaseBudgetBytes: number;
  overBudget: boolean;
  openReports: number;
  reportsOverdue: boolean;
}

function megabytesFromEnv(name: string, fallbackMb: number): number {
  const mb = Number(process.env[name] ?? String(fallbackMb));
  return (Number.isFinite(mb) && mb > 0 ? mb : fallbackMb) * 1024 * 1024;
}

export const storageBudgetBytes = () => megabytesFromEnv("CHAT_STORAGE_BUDGET_MB", 150);
export const databaseBudgetBytes = () => megabytesFromEnv("DATABASE_BUDGET_MB", 400);

export async function runChatRetention(now = new Date()): Promise<RetentionResult> {
  const messageCutoff = new Date(now.getTime() - MESSAGE_RETENTION_DAYS * DAY_MS);

  let messages = 0;
  let incomplete = false;
  for (let batch = 0; batch < MAX_BATCHES; batch++) {
    const deleted = await deleteMessagesBefore(messageCutoff, BATCH_SIZE);
    messages += deleted;
    if (deleted < BATCH_SIZE) break;
    if (batch === MAX_BATCHES - 1) incomplete = true;
  }

  const reports = await deleteReviewedReportsBefore(
    new Date(now.getTime() - REPORT_RETENTION_DAYS * DAY_MS)
  );
  const requestEvents = await deleteRequestEventsBefore(
    new Date(now.getTime() - REQUEST_EVENT_RETENTION_DAYS * DAY_MS)
  );
  const anHourAgo = new Date(now.getTime() - HOUR_MS);
  const tickets = await deleteExpiredWsTickets(anHourAgo);
  const resetGrants = await deleteExpiredPasswordResetGrants(anHourAgo);
  const mealRequests = await deleteMealLogRequestsBefore(new Date(now.getTime() - 2 * DAY_MS));
  const accountRecords = await deleteAccountRecordsBefore(
    new Date(now.getTime() - ACCOUNT_RECORD_RETENTION_DAYS * DAY_MS)
  );

  const storage = await chatStorageBytes();
  const budgetBytes = storageBudgetBytes();
  const dbBudget = databaseBudgetBytes();
  const backlog = await openReportBacklog();
  const reportsOverdue =
    backlog.oldest !== null &&
    now.getTime() - backlog.oldest.getTime() > REPORT_ACKNOWLEDGE_HOURS * HOUR_MS;

  return {
    deleted: { messages, reports, requestEvents, tickets, resetGrants, mealRequests, accountRecords },
    incomplete,
    chatBytes: storage.chat,
    databaseBytes: storage.database,
    budgetBytes,
    databaseBudgetBytes: dbBudget,
    overBudget: storage.chat > budgetBytes || storage.database > dbBudget,
    openReports: backlog.count,
    reportsOverdue,
  };
}
