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
 * Counting is by rows created in the last 24 hours, checked before the
 * insert. Two requests racing at the very edge can both pass; overshooting a
 * runaway-protection limit by one is harmless, and it keeps the check cheap
 * (one indexed count, no extra table).
 */

import { TooManyRequestsError } from "@/lib/utils/errors";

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
