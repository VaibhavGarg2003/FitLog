/**
 * Write budgets — how much one account may add in a day
 * ══════════════════════════════════════════════════════
 *
 * Supabase's free plan has 500 MB for the whole database. Chat already has
 * per-user limits; every other write (foods, weigh-ins, workouts, templates)
 * had none, so one buggy client or one bad actor could fill the database and
 * take the app down for everyone (launch audit C11).
 *
 * The numbers are far above real use — a heavy day is ~30 foods and one or
 * two workouts — so nobody honest ever meets them. They exist to stop runaway
 * scripts, not people.
 *
 * Counting is by rows created in the last 24 hours, inside the same
 * transaction as the insert, AFTER taking a per-account lock for that kind
 * of row (lockWriteBudget). Without the lock, forty requests fired at once
 * all counted "19 of 20" and all inserted (Codex review, launch round 1);
 * with it they queue, and each one counts the rows the previous one wrote.
 * The lock is per account and per kind, so nobody else ever waits on it.
 */

import type { Prisma } from "@prisma/client";
import { ServiceUnavailableError, TooManyRequestsError } from "@/lib/utils/errors";
import { isLockTimeout } from "@/lib/repositories/prisma-errors";

export const DAILY_WRITE_LIMITS = {
  /** Food rows logged (manual + AI meals). */
  mealFoods: 200,
  /** Workout sessions started or imported. */
  workoutSessions: 20,
  /** Sets logged across all sessions. */
  workoutSets: 800,
  /** Weigh-ins written (one per date, but dates can be back-filled). */
  weighIns: 60,
  /** Custom foods created. */
  customFoods: 50,
  /** Templates created. */
  templates: 30,
} as const;

/** Most templates / custom foods one account may keep at once. */
export const TOTAL_LIMITS = {
  templates: 100,
  customFoods: 500,
} as const;

export const ONE_DAY_MS = 24 * 60 * 60 * 1000;

export type BudgetKind = keyof typeof DAILY_WRITE_LIMITS;

/**
 * Serialise this account's writes of one kind until the transaction ends.
 * The key format is shared with the Django share service (templates copied
 * from a shared link): `fitlog:write-budget:<kind>:<userId>`.
 */
export async function lockWriteBudget(
  tx: Prisma.TransactionClient,
  userId: string,
  kind: BudgetKind
): Promise<void> {
  const key = `fitlog:write-budget:${kind}:${userId}`;
  // Wait at most LOCK_WAIT for the lock, well inside Prisma's 5-second
  // interactive-transaction limit. Without a bound, a long queue expired the
  // whole transaction and surfaced as an unexplained 500 (Codex review,
  // launch round 2). Now the caller gets a clear "busy, try again" (503).
  await tx.$executeRawUnsafe(`SET LOCAL lock_timeout = '${LOCK_WAIT_MS}ms'`);
  try {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${key}, 0))`;
  } catch (error) {
    if (isLockTimeout(error)) throw busyError();
    throw error;
  }
}

/** How long a write waits for its account's budget lock. */
const LOCK_WAIT_MS = 3000;

const busyError = () =>
  new ServiceUnavailableError(
    "FitLog is busy saving your other changes. Please try again in a moment.",
    5
  );

/** Rows newer than this count towards today's budget. */
export const budgetWindowStart = (now = new Date()) => new Date(now.getTime() - ONE_DAY_MS);

/**
 * Refuse the write when `alreadyUsed + adding` would pass the limit.
 * `what` completes "You've logged a lot of … today".
 */
export function assertWithinBudget(
  alreadyUsed: number,
  adding: number,
  limit: number,
  what: string
): void {
  if (alreadyUsed + adding > limit) {
    throw new TooManyRequestsError(
      `You've added a lot of ${what} in the last 24 hours, more than FitLog allows (${limit}). ` +
        "This limit protects the service; try again tomorrow."
    );
  }
}

/** Refuse when an account already keeps `limit` of something. */
export function assertWithinTotal(current: number, limit: number, what: string): void {
  if (current >= limit) {
    throw new TooManyRequestsError(
      `You have ${current} ${what}, the most FitLog keeps per account. Delete some to add more.`
    );
  }
}
