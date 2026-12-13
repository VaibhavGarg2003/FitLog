/**
 * Export Repository — everything one user has stored, read for download
 * ═════════════════════════════════════════════════════════════════════
 *
 * Feeds GET /api/account/export ("Download my data"). Read-only.
 *
 * TWO SHAPES OF QUERY
 * ───────────────────
 * • Small, bounded tables (profile, goals, templates…) are read whole.
 * • The three that grow without limit — workouts, meals, chat messages — are
 *   read in pages through an async generator, so a five-year account never
 *   has to fit in memory at once and the response can start streaming before
 *   the last page is read.
 *
 * WHAT IS LEFT OUT, ON PURPOSE
 * ────────────────────────────
 * • Internal machinery: report lease tokens, fact hashes, idempotency keys,
 *   live-chat tickets. Not personal data, and meaningless outside the app.
 * • Other people's data: messages RECEIVED, and the copy of someone else's
 *   message attached to a report. They belong to the person who wrote them.
 *
 * Calendar-day columns (@db.Date) are written as "YYYY-MM-DD", not as a
 * midnight-UTC timestamp that a reader could mistake for an instant.
 */

import { prisma } from "@/lib/supabase/prisma";
import { dbDateToCalendarDay } from "@/lib/utils/local-date";

/** Rows per page for the unbounded tables. */
export const EXPORT_PAGE_SIZE = 200;

const day = (d: Date) => dbDateToCalendarDay(d);

/** A copy of `row` without the named keys (row ids the export has no use for). */
function without<T extends object, K extends keyof T>(row: T, ...keys: K[]): Omit<T, K> {
  const copy = { ...row };
  for (const key of keys) delete copy[key];
  return copy;
}

export async function exportAccount(userId: string) {
  return prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      email: true,
      name: true,
      avatarUrl: true,
      createdAt: true,
      updatedAt: true,
    },
  });
}

export async function exportProfile(userId: string) {
  const profile = await prisma.profile.findUnique({ where: { userId } });
  if (!profile) return null;
  // Drop the row's own ids: the export is already scoped to this account.
  return without(profile, "id", "userId");
}

export async function exportGoals(userId: string) {
  const goals = await prisma.goal.findMany({
    where: { userId },
    orderBy: [{ startDate: "asc" }, { id: "asc" }],
    include: { checkpoints: { orderBy: { weekNumber: "asc" } } },
  });
  return goals.map((goal) => ({
    type: goal.type,
    status: goal.status,
    startValue: goal.startValue,
    targetValue: goal.targetValue,
    startDate: day(goal.startDate),
    targetDate: day(goal.targetDate),
    midpointReview: goal.midpointReview,
    createdAt: goal.createdAt,
    updatedAt: goal.updatedAt,
    checkpoints: goal.checkpoints.map((checkpoint) => ({
      weekNumber: checkpoint.weekNumber,
      targetValue: checkpoint.targetValue,
      actualValue: checkpoint.actualValue,
      isHit: checkpoint.isHit,
    })),
  }));
}

export async function exportTargetHistory(userId: string) {
  const rows = await prisma.targetRevision.findMany({
    where: { userId },
    orderBy: { effectiveFrom: "asc" },
  });
  return rows.map((row) => ({
    effectiveFrom: day(row.effectiveFrom),
    tdee: row.tdee,
    targetCalories: row.targetCalories,
    targetProtein: row.targetProtein,
    targetCarbs: row.targetCarbs,
    targetFat: row.targetFat,
    goal: row.goal,
    weightKg: row.weightKg,
    source: row.source,
    createdAt: row.createdAt,
  }));
}

export async function exportWeightLogs(userId: string) {
  const rows = await prisma.weightLog.findMany({
    where: { userId },
    orderBy: { date: "asc" },
  });
  return rows.map((row) => ({
    date: day(row.date),
    weightKg: row.weightKg,
    notes: row.notes,
    createdAt: row.createdAt,
  }));
}

export async function exportStepLogs(userId: string) {
  const rows = await prisma.stepLog.findMany({
    where: { userId },
    orderBy: { date: "asc" },
  });
  return rows.map((row) => ({
    date: day(row.date),
    count: row.count,
    source: row.source,
    createdAt: row.createdAt,
  }));
}

export async function exportCustomFoods(userId: string) {
  const rows = await prisma.customFood.findMany({
    where: { userId },
    orderBy: { name: "asc" },
  });
  return rows.map((row) => without(row, "id", "userId"));
}

export async function exportWorkoutTemplates(userId: string) {
  const rows = await prisma.workoutTemplate.findMany({
    where: { userId },
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
  });
  return rows.map((row) => ({
    name: row.name,
    splitType: row.splitType,
    exercises: row.exercises,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  }));
}

export async function exportCoachReports(userId: string) {
  const rows = await prisma.periodInsight.findMany({
    where: { userId },
    orderBy: [{ periodStart: "asc" }, { periodType: "asc" }],
    // An explicit list: lease tokens and fact hashes stay behind.
    select: {
      periodType: true,
      periodStart: true,
      coveredStart: true,
      periodEnd: true,
      partial: true,
      status: true,
      content: true,
      highlights: true,
      suggestion: true,
      facts: true,
      provider: true,
      generatedAt: true,
      createdAt: true,
    },
  });
  return rows.map((row) => ({
    ...row,
    periodStart: day(row.periodStart),
    coveredStart: day(row.coveredStart),
    periodEnd: day(row.periodEnd),
  }));
}

/** The older weekly reports (table kept read-only since period_insights). */
export async function exportLegacyWeeklyReports(userId: string) {
  const rows = await prisma.weeklyInsight.findMany({
    where: { userId },
    orderBy: { weekStart: "asc" },
  });
  return rows.map((row) => ({
    weekStart: day(row.weekStart),
    content: row.content,
    highlights: row.highlights,
    suggestion: row.suggestion,
    provider: row.provider,
    createdAt: row.createdAt,
  }));
}

/** Handle, buddies, blocks and reports made. Null when buddies was never set up. */
export async function exportSocial(userId: string) {
  const handleOf = { select: { socialProfile: { select: { handle: true } } } } as const;

  const [profile, buddyships, blocks, reports] = await Promise.all([
    prisma.socialProfile.findUnique({
      where: { userId },
      select: {
        handle: true,
        inviteCode: true,
        readReceipts: true,
        createdAt: true,
        updatedAt: true,
      },
    }),
    prisma.buddyship.findMany({
      where: { OR: [{ userLowId: userId }, { userHighId: userId }] },
      orderBy: [{ requestedAt: "asc" }, { id: "asc" }],
      include: { userLow: handleOf, userHigh: handleOf },
    }),
    prisma.userBlock.findMany({
      where: { blockerId: userId },
      orderBy: { createdAt: "asc" },
      include: { blocked: handleOf },
    }),
    prisma.userReport.findMany({
      where: { reporterId: userId },
      orderBy: { createdAt: "asc" },
      // `evidence` is a copy of the OTHER person's message — not exported.
      select: { reason: true, details: true, status: true, createdAt: true },
    }),
  ]);

  return {
    profile,
    buddies: buddyships.map((row) => {
      const other = row.userLowId === userId ? row.userHigh : row.userLow;
      return {
        // The other person is identified only by the handle they made public.
        buddyHandle: other.socialProfile?.handle ?? null,
        status: row.status,
        requestedByMe: row.requestedById === userId,
        requestedAt: row.requestedAt,
        respondedAt: row.respondedAt,
      };
    }),
    blocked: blocks.map((row) => ({
      handle: row.blocked.socialProfile?.handle ?? null,
      blockedAt: row.createdAt,
    })),
    reportsMade: reports,
  };
}

// ── The unbounded tables, in pages ────────────────────────────────────────
//
// Offset paging (skip/take) under a stable, indexed order. Keyset paging
// would be the choice for a hot path; this runs a few times in an account's
// life, and offsets keep the output in the order a person expects (by date).

export async function* exportWorkoutPages(userId: string, pageSize = EXPORT_PAGE_SIZE) {
  for (let skip = 0; ; skip += pageSize) {
    const rows = await prisma.workoutSession.findMany({
      where: { userId },
      orderBy: [{ date: "asc" }, { id: "asc" }],
      skip,
      take: pageSize,
      include: {
        exerciseSets: {
          orderBy: [{ createdAt: "asc" }, { setNumber: "asc" }],
          include: { exercise: { select: { name: true, muscleGroup: true } } },
        },
      },
    });
    if (rows.length === 0) return;

    yield rows.map((session) => ({
      date: day(session.date),
      mode: session.mode,
      splitType: session.splitType,
      status: session.status,
      durationMin: session.durationMin,
      rpe: session.rpe,
      caloriesBurnedLow: session.caloriesBurnedLow,
      caloriesBurnedHigh: session.caloriesBurnedHigh,
      startedAt: session.startedAt,
      endedAt: session.endedAt,
      notes: session.notes,
      createdAt: session.createdAt,
      sets: session.exerciseSets.map((set) => ({
        exercise: set.exercise.name,
        muscleGroup: set.exercise.muscleGroup,
        setNumber: set.setNumber,
        weight: set.weight,
        reps: set.reps,
        rpe: set.rpe,
        isWarmup: set.isWarmup,
        isPR: set.isPR,
        createdAt: set.createdAt,
      })),
    }));

    if (rows.length < pageSize) return;
  }
}

export async function* exportMealPages(userId: string, pageSize = EXPORT_PAGE_SIZE) {
  for (let skip = 0; ; skip += pageSize) {
    const rows = await prisma.mealEntry.findMany({
      where: { userId },
      orderBy: [{ date: "asc" }, { id: "asc" }],
      skip,
      take: pageSize,
      include: { mealFoods: { orderBy: [{ createdAt: "asc" }, { id: "asc" }] } },
    });
    if (rows.length === 0) return;

    yield rows.map((meal) => ({
      date: day(meal.date),
      mealType: meal.mealType,
      loggingPath: meal.loggingPath,
      notes: meal.notes,
      createdAt: meal.createdAt,
      foods: meal.mealFoods.map((food) => ({
        name: food.name,
        quantity: food.quantity,
        unit: food.unit,
        calories: food.calories,
        protein: food.protein,
        carbs: food.carbs,
        fat: food.fat,
        isRestaurant: food.isRestaurant,
      })),
    }));

    if (rows.length < pageSize) return;
  }
}

/** Messages the user SENT. Received messages belong to their senders. */
export async function* exportSentMessagePages(userId: string, pageSize = EXPORT_PAGE_SIZE) {
  for (let skip = 0; ; skip += pageSize) {
    const rows = await prisma.message.findMany({
      where: { senderId: userId },
      orderBy: [{ createdAt: "asc" }, { id: "asc" }],
      skip,
      take: pageSize,
      select: { conversationId: true, body: true, createdAt: true },
    });
    if (rows.length === 0) return;
    yield rows;
    if (rows.length < pageSize) return;
  }
}
