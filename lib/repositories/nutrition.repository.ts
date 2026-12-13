/**
 * Nutrition Repository — Raw Prisma Queries
 * ══════════════════════════════════════════
 *
 * Handles all database reads/writes for meal logging.
 *
 * TABLES USED:
 * ────────────
 * MealEntry — one per meal (breakfast/lunch/dinner/snack) per day
 * MealFood  — individual food items within a meal entry
 *
 * A MealEntry can have many MealFood items.
 * Example: Lunch MealEntry → [Roti ×2, Dal, Chicken Curry]
 */

import { prisma } from "@/lib/supabase/prisma";
import { NotFoundError } from "@/lib/utils/errors";
import { Prisma } from "@prisma/client";
import { isUniqueViolation } from "@/lib/repositories/prisma-errors";
import {
  DAILY_WRITE_LIMITS,
  assertWithinBudget,
  budgetWindowStart,
  lockWriteBudget,
} from "@/lib/repositories/write-budget";

type Tx = Prisma.TransactionClient;

/** What a meal write returns when its request id was already applied. */
export const ALREADY_LOGGED = { alreadyLogged: true } as const;

/**
 * Retry safety (launch audit N8): mark the browser's id for this action as
 * COMPLETED in the same transaction as the meal write. True = this request
 * writes the meal; false = the same action already committed, so nothing
 * must be written again. No id (an older client) = always writes.
 *
 * Three cases: an AI meal claimed the id before its AI call (row exists,
 * completed_at NULL → complete it); a manual log arrives with a fresh id (no
 * row → create it completed); or it is a retry (row already completed).
 * Concurrent copies serialise on the row lock of the UPDATE, or race on the
 * primary key of the INSERT (handled by wasRacingRetry).
 */
async function completeMealRequest(tx: Tx, userId: string, requestId?: string): Promise<boolean> {
  if (!requestId) return true;
  const claimed = await tx.mealLogRequest.updateMany({
    where: { userId, requestId, completedAt: null },
    data: { completedAt: new Date() },
  });
  if (claimed.count === 1) return true;

  const existing = await tx.mealLogRequest.findUnique({
    where: { userId_requestId: { userId, requestId } },
    select: { requestId: true },
  });
  if (existing) return false;

  await tx.mealLogRequest.create({ data: { userId, requestId, completedAt: new Date() } });
  return true;
}

/** An AI meal's claim older than this is abandoned (crashed mid-call) and may be taken over. */
const STALE_CLAIM_MS = 2 * 60 * 1000;

export type MealClaim = "claimed" | "done" | "in-progress";

/**
 * Claim an AI meal request BEFORE calling the AI, so a duplicate copy of the
 * same request (a double tap, a retry while the first is still running) does
 * not spend a second AI call (Codex review, launch round 1).
 *
 *   "claimed"      this request may call the AI
 *   "done"         the meal was already logged — answer "already logged"
 *   "in-progress"  another copy is calling the AI right now — answer 409
 */
export async function beginMealRequest(userId: string, requestId: string): Promise<MealClaim> {
  const inserted = await prisma.$executeRaw`
    INSERT INTO meal_log_requests (user_id, request_id)
    VALUES (${userId}, ${requestId}::uuid)
    ON CONFLICT DO NOTHING
  `;
  if (inserted === 1) return "claimed";

  // Take over a claim abandoned by a crashed request (never a completed one).
  const takenOver = await prisma.mealLogRequest.updateMany({
    where: {
      userId,
      requestId,
      completedAt: null,
      createdAt: { lt: new Date(Date.now() - STALE_CLAIM_MS) },
    },
    data: { createdAt: new Date() },
  });
  if (takenOver.count === 1) return "claimed";

  const row = await prisma.mealLogRequest.findUnique({
    where: { userId_requestId: { userId, requestId } },
    select: { completedAt: true },
  });
  return row?.completedAt ? "done" : "in-progress";
}

/** The AI call failed: drop the claim so the user's retry can run. */
export async function releaseMealRequest(userId: string, requestId: string): Promise<void> {
  await prisma.mealLogRequest.deleteMany({ where: { userId, requestId, completedAt: null } });
}

/** Two copies of the same retry raced; the loser's insert hit the primary key. */
async function wasRacingRetry(error: unknown, userId: string, requestId?: string) {
  if (!requestId || !isUniqueViolation(error)) return false;
  const row = await prisma.mealLogRequest.findUnique({
    where: { userId_requestId: { userId, requestId } },
  });
  return row !== null;
}

/** Daily cap on logged food rows (lib/repositories/write-budget.ts). */
async function assertFoodBudget(tx: Tx, userId: string, adding: number) {
  await lockWriteBudget(tx, userId, "mealFoods");
  const used = await tx.mealFood.count({
    where: { mealEntry: { userId }, createdAt: { gte: budgetWindowStart() } },
  });
  assertWithinBudget(used, adding, DAILY_WRITE_LIMITS.mealFoods, "foods");
}


/**
 * Get all meal entries for a user on a specific date.
 * Returns entries with their food items included.
 */
export async function getMealEntriesByDate(userId: string, date: string) {
  return prisma.mealEntry.findMany({
    where: {
      userId,
      date: new Date(date),
    },
    include: {
      mealFoods: {
        include: {
          food: {
            select: {
              id: true,
              name: true,
              nameHindi: true,
              defaultUnit: true,
              defaultGrams: true,
            },
          },
        },
      },
    },
    orderBy: { createdAt: "asc" },
  });
}

/**
 * Get daily nutrition totals for a user on a specific date.
 * Uses Prisma aggregation — single query, no fetching all rows.
 */
export async function getDailySummary(userId: string, date: string) {
  const result = await prisma.mealFood.aggregate({
    where: {
      mealEntry: {
        userId,
        date: new Date(date),
      },
    },
    _sum: {
      calories: true,
      protein: true,
      carbs: true,
      fat: true,
    },
  });

  return {
    totalCalories: Math.round(result._sum.calories ?? 0),
    totalProtein: Math.round(result._sum.protein ?? 0),
    totalCarbs: Math.round(result._sum.carbs ?? 0),
    totalFat: Math.round(result._sum.fat ?? 0),
  };
}

/**
 * Log a food item under a meal entry.
 * Creates the MealEntry if it doesn't exist yet (upsert by userId+date+mealType).
 */
export async function logFood(
  userId: string,
  data: {
    date: string;
    mealType: "BREAKFAST" | "LUNCH" | "DINNER" | "SNACK";
    foodId?: string;
    name: string;
    quantity: number;
    unit: string;
    calories: number;
    protein: number;
    carbs: number;
    fat: number;
    isRestaurant?: boolean;
    /** The browser's id for this action; a retry re-sends the same one. */
    requestId?: string;
  }
) {
  try {
    return await prisma.$transaction(async (tx) => {
      if (!(await completeMealRequest(tx, userId, data.requestId))) return ALREADY_LOGGED;
      await assertFoodBudget(tx, userId, 1);

      // Upsert the meal entry — atomic, arbitrated by the DB's unique
      // constraint on (userId, date, mealType). The old find-then-create was
      // a check-then-act race: two concurrent requests could both see "no
      // entry" and both create one. Duplicate LUNCH rows made foods appear
      // to vanish. upsert + the constraint make that impossible on ANY path.
      const mealEntry = await tx.mealEntry.upsert({
        where: {
          userId_date_mealType: {
            userId,
            date: new Date(data.date),
            mealType: data.mealType,
          },
        },
        update: {},
        create: {
          userId,
          date: new Date(data.date),
          mealType: data.mealType,
        },
    });

    // Add the food item to this meal entry
    const mealFood = await tx.mealFood.create({
      data: {
        mealEntryId: mealEntry.id,
        foodId: data.foodId || null,
        name: data.name,
        quantity: data.quantity,
        unit: data.unit,
        calories: data.calories,
        protein: data.protein,
        carbs: data.carbs,
        fat: data.fat,
        isRestaurant: data.isRestaurant ?? false,
      },
    });

    return { mealEntry, mealFood };
    });
  } catch (error) {
    if (await wasRacingRetry(error, userId, data.requestId)) return ALREADY_LOGGED;
    throw error;
  }
}

/**
 * Log MANY food items under one meal entry in a single transaction.
 *
 * Used by the AI meal parser: a 4-item meal becomes ONE entry upsert +
 * ONE createMany instead of 4 separate transactions (N+1). Also makes the
 * meal atomic — a failure mid-way logs nothing rather than half a meal.
 */
export async function logFoodsBatch(
  userId: string,
  data: {
    date: string;
    mealType: "BREAKFAST" | "LUNCH" | "DINNER" | "SNACK";
    foods: Array<{
      foodId?: string | null;
      name: string;
      quantity: number;
      unit: string;
      calories: number;
      protein: number;
      carbs: number;
      fat: number;
      isRestaurant?: boolean;
    }>;
    /** The browser's id for this action; a retry re-sends the same one. */
    requestId?: string;
  }
) {
  try {
    return await prisma.$transaction(async (tx) => {
      if (!(await completeMealRequest(tx, userId, data.requestId))) return ALREADY_LOGGED;
      await assertFoodBudget(tx, userId, data.foods.length);

      const mealEntry = await tx.mealEntry.upsert({
        where: {
          userId_date_mealType: {
            userId,
            date: new Date(data.date),
            mealType: data.mealType,
          },
        },
        update: {},
        create: {
          userId,
          date: new Date(data.date),
          mealType: data.mealType,
          loggingPath: "NLP",
        },
    });

    await tx.mealFood.createMany({
      data: data.foods.map((f) => ({
        mealEntryId: mealEntry.id,
        foodId: f.foodId ?? null,
        name: f.name,
        quantity: f.quantity,
        unit: f.unit,
        calories: f.calories,
        protein: f.protein,
        carbs: f.carbs,
        fat: f.fat,
        isRestaurant: f.isRestaurant ?? false,
      })),
    });

    return { mealEntryId: mealEntry.id, count: data.foods.length };
    });
  } catch (error) {
    if (await wasRacingRetry(error, userId, data.requestId)) return ALREADY_LOGGED;
    throw error;
  }
}

/** Retention: request ids only matter for the retry window. */
export async function deleteMealLogRequestsBefore(cutoff: Date): Promise<number> {
  const { count } = await prisma.mealLogRequest.deleteMany({ where: { createdAt: { lt: cutoff } } });
  return count;
}

/**
 * Delete a single food item from a meal.
 * If the meal entry has no more foods after this, deletes the entry too.
 */
export async function deleteMealFood(mealFoodId: string, userId: string) {
  return prisma.$transaction(async (tx) => {
    // First verify this belongs to the user (security check)
    const mealFood = await tx.mealFood.findUnique({
      where: { id: mealFoodId },
      include: {
        mealEntry: { select: { id: true, userId: true } },
      },
    });

    if (!mealFood || mealFood.mealEntry.userId !== userId) {
      throw new NotFoundError("Food item not found or not authorized");
    }

    // Delete the food item
    await tx.mealFood.delete({ where: { id: mealFoodId } });

    // Check if the meal entry is now empty
    const remainingFoods = await tx.mealFood.count({
      where: { mealEntryId: mealFood.mealEntry.id },
    });

    // If no foods left, clean up the empty meal entry
    if (remainingFoods === 0) {
      await tx.mealEntry.delete({
        where: { id: mealFood.mealEntry.id },
      });
    }

    return { deleted: true };
  });
}
