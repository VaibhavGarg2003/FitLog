/**
 * Launch-readiness changes against a REAL Postgres (constraints, unique keys,
 * transactions). Runs in CI's integration step; skipped without
 * TEST_DATABASE_URL, like the other *.integration.test.ts suites.
 *
 *   TEST_DATABASE_URL=postgresql://… npx vitest run lib/repositories/launch-readiness.integration.test.ts
 */

import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import type { PrismaClient } from "@prisma/client";

const TEST_URL = process.env.TEST_DATABASE_URL;

describe.skipIf(!TEST_URL)("launch readiness (integration)", () => {
  let prisma: PrismaClient;
  let nutrition: typeof import("./nutrition.repository");
  let grants: typeof import("./password-reset.repository");
  let invites: typeof import("./beta-invite.repository");
  let social: typeof import("./social.repository");
  let workout: typeof import("./workout.repository");

  const userId = crypto.randomUUID();
  const otherId = crypto.randomUUID();
  const DATE = "2026-12-13";

  beforeAll(async () => {
    process.env.DATABASE_URL = TEST_URL!;
    vi.resetModules();
    const g = globalThis as unknown as { prisma?: PrismaClient };
    if (g.prisma) {
      await g.prisma.$disconnect().catch(() => {});
      g.prisma = undefined;
    }
    prisma = (await import("@/lib/supabase/prisma")).prisma;
    nutrition = await import("./nutrition.repository");
    grants = await import("./password-reset.repository");
    invites = await import("./beta-invite.repository");
    social = await import("./social.repository");
    workout = await import("./workout.repository");

    for (const id of [userId, otherId]) {
      await prisma.user.create({ data: { id, email: `launch-${id}@example.com`, name: "Test" } });
    }
  }, 60_000);

  afterAll(async () => {
    if (!prisma) return;
    await prisma.userReport.deleteMany({ where: { reporterId: { in: [userId, otherId] } } });
    await prisma.user.deleteMany({ where: { id: { in: [userId, otherId] } } }).catch(() => {});
    await prisma.passwordResetGrant.deleteMany({ where: { userId } });
    await prisma.betaInvite.deleteMany({ where: { email: { contains: "launch-invite" } } });
    await prisma.$disconnect().catch(() => {});
  });

  const food = (name: string) => ({
    date: DATE,
    mealType: "LUNCH" as const,
    name,
    quantity: 100,
    unit: "g",
    calories: 120,
    protein: 4,
    carbs: 20,
    fat: 2,
  });

  const countFoods = (name: string) =>
    prisma.mealFood.count({ where: { name, mealEntry: { userId } } });

  describe("meal logging is retry-safe (N8)", () => {
    it("a retried request id writes the food once", async () => {
      const requestId = crypto.randomUUID();
      const first = await nutrition.logFood(userId, { ...food("dal"), requestId });
      const retry = await nutrition.logFood(userId, { ...food("dal"), requestId });
      expect("mealFood" in first).toBe(true);
      expect(retry).toEqual(nutrition.ALREADY_LOGGED);
      expect(await countFoods("dal")).toBe(1);
    });

    it("two copies of the same request racing still write once", async () => {
      const requestId = crypto.randomUUID();
      await Promise.all([
        nutrition.logFood(userId, { ...food("rice"), requestId }),
        nutrition.logFood(userId, { ...food("rice"), requestId }),
      ]);
      expect(await countFoods("rice")).toBe(1);
    });

    it("a NEW request id is a new food (logging a second roti on purpose)", async () => {
      await nutrition.logFood(userId, { ...food("roti"), requestId: crypto.randomUUID() });
      await nutrition.logFood(userId, { ...food("roti"), requestId: crypto.randomUUID() });
      expect(await countFoods("roti")).toBe(2);
    });

    it("a batch (AI meal) is retry-safe too", async () => {
      const requestId = crypto.randomUUID();
      const meal = { date: DATE, mealType: "DINNER" as const, foods: [food("paneer"), food("naan")], requestId };
      await nutrition.logFoodsBatch(userId, meal);
      expect(await nutrition.logFoodsBatch(userId, meal)).toEqual(nutrition.ALREADY_LOGGED);
      expect((await nutrition.beginMealRequest(userId, requestId)).status).toBe("done");
      expect(await countFoods("paneer")).toBe(1);
    });
  });

  describe("AI meals claim their request before the AI call (Codex review rounds 1–2)", () => {
    const meal = (requestId: string, claimToken?: string) => ({
      date: DATE,
      mealType: "SNACK" as const,
      foods: [food("chana")],
      requestId,
      claimToken,
    });
    const claim = async (requestId: string) => {
      const result = await nutrition.beginMealRequest(userId, requestId);
      if (result.status !== "claimed") throw new Error(`expected a claim, got ${result.status}`);
      return result.token;
    };

    it("a duplicate during the AI call is told to wait, then the meal logs once", async () => {
      const requestId = crypto.randomUUID();
      const token = await claim(requestId);
      expect((await nutrition.beginMealRequest(userId, requestId)).status).toBe("in-progress");

      await nutrition.logFoodsBatch(userId, meal(requestId, token));
      expect((await nutrition.beginMealRequest(userId, requestId)).status).toBe("done");
      expect(await nutrition.logFoodsBatch(userId, meal(requestId, token))).toEqual(nutrition.ALREADY_LOGGED);
      expect(await countFoods("chana")).toBe(1);
    });

    it("a failed AI call releases the claim so a retry can run", async () => {
      const requestId = crypto.randomUUID();
      const token = await claim(requestId);
      await nutrition.releaseMealRequest(userId, requestId, token);
      expect((await nutrition.beginMealRequest(userId, requestId)).status).toBe("claimed");
    });

    it("after a stale claim is taken over, the old holder can neither release nor complete it", async () => {
      const requestId = crypto.randomUUID();
      const oldToken = await claim(requestId);
      await prisma.mealLogRequest.update({
        where: { userId_requestId: { userId, requestId } },
        data: { createdAt: new Date(Date.now() - 3 * 60 * 1000) },
      });
      const newToken = await claim(requestId);

      // The old holder's release must not free the new holder's claim...
      await nutrition.releaseMealRequest(userId, requestId, oldToken);
      expect((await nutrition.beginMealRequest(userId, requestId)).status).toBe("in-progress");
      // ...and its late write is refused rather than logging the meal.
      await expect(nutrition.logFoodsBatch(userId, meal(requestId, oldToken))).rejects.toThrow(
        /still being logged/
      );
      // The current holder logs it exactly once.
      await nutrition.logFoodsBatch(userId, meal(requestId, newToken));
      expect((await nutrition.beginMealRequest(userId, requestId)).status).toBe("done");
    });
  });

  describe("daily food budget (C11)", () => {
    it("refuses a write past the daily limit", async () => {
      const entry = await prisma.mealEntry.findFirstOrThrow({ where: { userId } });
      const used = await prisma.mealFood.count({ where: { mealEntry: { userId } } });
      await prisma.mealFood.createMany({
        data: Array.from({ length: 200 - used }, (_, i) => ({
          mealEntryId: entry.id,
          name: `filler-${i}`,
          quantity: 1,
          unit: "g",
          calories: 1,
          protein: 0,
          carbs: 0,
          fat: 0,
        })),
      });
      await expect(nutrition.logFood(userId, food("one too many"))).rejects.toThrow(/24 hours/);
      expect(await countFoods("one too many")).toBe(0);
    });
  });

  describe("budgets hold under concurrency (Codex review round 1)", () => {
    it("forty parallel workout starts at 19/20 admit exactly one", async () => {
      // Its own user, so the earlier food filler does not interfere.
      const racer = crypto.randomUUID();
      await prisma.user.create({ data: { id: racer, email: `launch-race-${racer}@example.com` } });
      try {
        await prisma.workoutSession.createMany({
          data: Array.from({ length: 19 }, () => ({
            userId: racer,
            date: new Date(DATE),
            mode: "RECALL" as const,
            status: "COMPLETED" as const,
          })),
        });
        const results = await Promise.allSettled(
          Array.from({ length: 40 }, () =>
            workout.createSession(racer, { date: DATE, mode: "RECALL" })
          )
        );
        const admitted = results.filter((r) => r.status === "fulfilled").length;
        expect(admitted).toBe(1);
        expect(await prisma.workoutSession.count({ where: { userId: racer } })).toBe(20);
      } finally {
        await prisma.user.delete({ where: { id: racer } });
      }
    }, 60_000);
  });

  describe("a long queue for the budget lock is a clear 'busy', not a 500 (Codex round 2)", () => {
    it("gives up after the lock wait and says try again", async () => {
      const key = `fitlog:write-budget:workoutSessions:${userId}`;
      const holder = prisma.$transaction(
        async (tx) => {
          await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${key}, 0))`;
          await new Promise((resolve) => setTimeout(resolve, 4500));
        },
        { timeout: 15_000 }
      );
      await new Promise((resolve) => setTimeout(resolve, 300));
      const { ServiceUnavailableError } = await import("@/lib/utils/errors");
      await expect(workout.createSession(userId, { date: DATE, mode: "RECALL" })).rejects.toBeInstanceOf(
        ServiceUnavailableError
      );
      await holder;
    }, 30_000);
  });

  describe("password reset grants (B3)", () => {
    it("are single use, restorable after a failed update, and user-bound", async () => {
      const token = await grants.createPasswordResetGrant(userId);
      expect(await grants.spendPasswordResetGrant(otherId, token)).toBe(false);
      expect(await grants.spendPasswordResetGrant(userId, token)).toBe(true);
      expect(await grants.spendPasswordResetGrant(userId, token)).toBe(false);
      await grants.restorePasswordResetGrant(userId, token);
      expect(await grants.spendPasswordResetGrant(userId, token)).toBe(true);
    });

    it("expire", async () => {
      const token = await grants.createPasswordResetGrant(userId);
      await prisma.passwordResetGrant.updateMany({
        where: { userId, usedAt: null },
        data: { expiresAt: new Date(Date.now() - 1000) },
      });
      expect(await grants.spendPasswordResetGrant(userId, token)).toBe(false);
    });

    it("never store the token itself", async () => {
      const token = await grants.createPasswordResetGrant(userId);
      expect(await prisma.passwordResetGrant.count({ where: { tokenHash: token } })).toBe(0);
    });
  });

  describe("beta invites (B7)", () => {
    it("match any letter case and are stored normalised", async () => {
      await invites.addBetaInvite("  Launch-Invite@Example.COM ", userId, "friend");
      expect(await invites.isEmailInvited("launch-invite@example.com")).toBe(true);
      expect(await invites.isEmailInvited("LAUNCH-INVITE@EXAMPLE.COM")).toBe(true);
      expect(await invites.removeBetaInvite("Launch-Invite@example.com")).toBe(true);
      expect(await invites.isEmailInvited("launch-invite@example.com")).toBe(false);
    });

    it("the database refuses an un-normalised address", async () => {
      await expect(
        prisma.betaInvite.create({ data: { email: "Launch-Invite-Raw@Example.com" } })
      ).rejects.toThrow();
    });
  });

  describe("report moderation (N6/N7)", () => {
    it("review is recorded once; retention keeps OPEN reports", async () => {
      const open = await prisma.userReport.create({
        data: { reporterId: userId, reportedUserId: otherId, reason: "SPAM", createdAt: new Date("2020-01-01") },
      });
      const reviewed = await prisma.userReport.create({
        data: { reporterId: userId, reportedUserId: otherId, reason: "OTHER" },
      });

      expect(await social.markReportReviewed(reviewed.id, userId, "No action needed")).toBe(true);
      expect(await social.markReportReviewed(reviewed.id, userId, "again")).toBe(false);

      // Pretend the review happened long ago, then run retention's delete.
      await prisma.userReport.update({
        where: { id: reviewed.id },
        data: { reviewedAt: new Date("2020-01-01") },
      });
      await social.deleteReviewedReportsBefore(new Date("2021-01-01"));

      expect(await prisma.userReport.findUnique({ where: { id: reviewed.id } })).toBeNull();
      // A years-old OPEN report survives: nobody has looked at it yet.
      expect(await prisma.userReport.findUnique({ where: { id: open.id } })).not.toBeNull();
    });

    it("the database refuses a REVIEWED report without a review date", async () => {
      await expect(
        prisma.userReport.create({
          data: { reporterId: userId, reportedUserId: otherId, reason: "SPAM", status: "REVIEWED" },
        })
      ).rejects.toThrow();
    });
  });
});
