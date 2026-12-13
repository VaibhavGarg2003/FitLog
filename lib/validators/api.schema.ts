/**
 * API Request Validation Schemas (Zod)
 * ═════════════════════════════════════
 *
 * HOUSE RULE: no request body reaches the service layer without passing a
 * schema. The database must never be the first place bad data gets noticed —
 * a negative-calorie write silently corrupts every chart, AI insight, and
 * adaptive-TDEE calculation that later reads it.
 *
 * The onboarding route established the pattern (onboarding.schema.ts);
 * these schemas extend it to every other mutating route.
 *
 * USAGE (same shape in every route):
 *   const parsed = someSchema.safeParse(await request.json());
 *   if (!parsed.success) return 400 with parsed.error
 */

import { z } from "zod";
import { isValidTimeZone } from "@/lib/utils/local-date";

/** "YYYY-MM-DD" — the only date format the API accepts */
/**
 * A calendar day, "YYYY-MM-DD", that really exists.
 *
 * The shape alone is not enough: "2026-02-31" matches it, and JavaScript
 * silently rolls it into March — a meal or workout filed days away from where
 * the user put it — while "2026-99-99" becomes Invalid Date and a 500. So the
 * day must survive a round trip through a UTC date, and fall in a sane range.
 */
export const dateStrSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Date must be YYYY-MM-DD")
  .refine((value) => {
    const parsed = new Date(`${value}T00:00:00Z`);
    const year = parsed.getUTCFullYear();
    return (
      !Number.isNaN(parsed.getTime()) &&
      parsed.toISOString().slice(0, 10) === value &&
      year >= 1900 &&
      year <= 2100
    );
  }, "That date does not exist");

export const mealTypeSchema = z.enum([
  "BREAKFAST",
  "LUNCH",
  "DINNER",
  "SNACK",
]);

// ─── POST /api/nutrition/log — database food ─────────────────
export const logDbFoodSchema = z.object({
  foodId: z.string().min(1),
  date: dateStrSchema,
  mealType: mealTypeSchema,
  quantityGrams: z.number().positive().max(5000),
  isRestaurant: z.boolean().default(false),
  // The browser's id for this action; a retry re-sends the same one, so a
  // lost response never logs the food twice (launch audit N8).
  requestId: z.string().uuid().optional(),
});

// ─── POST /api/nutrition/log — custom food ───────────────────
export const logCustomFoodSchema = z.object({
  date: dateStrSchema,
  mealType: mealTypeSchema,
  name: z.string().trim().min(1).max(100),
  quantity: z.number().positive().max(5000),
  unit: z.string().max(20).default("g"),
  calories: z.number().min(0).max(10000),
  protein: z.number().min(0).max(1000).default(0),
  carbs: z.number().min(0).max(1000).default(0),
  fat: z.number().min(0).max(1000).default(0),
  // The browser's id for this action; a retry re-sends the same one, so a
  // lost response never logs the food twice (launch audit N8).
  requestId: z.string().uuid().optional(),
});

// ─── /api/foods/custom — user-owned food entries ─────────────
//
// Macros are per 100g, matching the seeded `foods` table so both kinds of
// result can be priced with identical maths. Calories are NOT cross-checked
// against protein/carbs/fat: users copy the two numbers off a tub label and
// those rarely reconcile exactly (rounding, fibre, sugar alcohols). Rejecting
// a label the user is reading verbatim would be the wrong call.
export const customFoodSchema = z.object({
  name: z.string().trim().min(1).max(80),
  category: z.string().trim().max(40).nullish(),
  caloriesPer100g: z.number().min(0).max(1000),
  proteinPer100g: z.number().min(0).max(100),
  carbsPer100g: z.number().min(0).max(100),
  fatPer100g: z.number().min(0).max(100),
  fiberPer100g: z.number().min(0).max(100).nullish(),
  defaultUnit: z.string().trim().max(20).default("g"),
  defaultGrams: z.number().positive().max(2000).default(100),
});

// PATCH — every field optional, but at least one must be present, otherwise
// the request is a no-op the caller probably didn't intend.
export const updateCustomFoodSchema = customFoodSchema
  .partial()
  .refine((v) => Object.keys(v).length > 0, {
    message: "Provide at least one field to update",
  });

// ─── POST /api/workout — start a session ─────────────────────
export const startWorkoutSchema = z.object({
  date: dateStrSchema.optional(),
  mode: z.enum(["LIVE", "RECALL"]).default("RECALL"),
  splitType: z
    .enum(["PPL", "UPPER_LOWER", "BRO", "FULL_BODY", "CUSTOM"])
    .optional(),
});

// ─── POST /api/workout/[id]/sets — log a set ─────────────────
//
// weight/reps are POSITIVE, not just non-negative: a set at 0 kg or 0 reps
// isn't a set, and a negative load is nonsense the volume maths would happily
// consume. rpe is the 1-5 "Intensity" scale the UI actually offers — the old
// 1-10 RPE bound let the inline set editor save a 7 that no picker could
// produce and no label could describe.
//
// setNumber stays accepted and bounded but is now ADVISORY — the server
// derives max(setNumber)+1 under the session lock. Keeping the field avoids
// client/server version skew during deploy.
//
// clientRequestId: optional UUID generated once per logging attempt on the
// client; retries reuse it so a request that succeeded server-side but failed
// client-side is a no-op (idempotent replay via unique (session, client_request_id)).
export const logSetSchema = z.object({
  exerciseId: z.string().min(1),
  setNumber: z.number().int().min(1).max(100),
  weight: z.number().positive().max(1000).optional(),
  reps: z.number().int().positive().max(200).optional(),
  rpe: z.number().int().min(1).max(5).optional(),
  isWarmup: z.boolean().default(false),
  clientRequestId: z.string().uuid().optional(),
});

// ─── PUT /api/workout/[id]/sets — finish a session ───────────
export const finishSessionSchema = z.object({
  durationMin: z.number().int().positive().max(1440),
  rpe: z.number().int().min(1).max(10).optional(),
  notes: z.string().max(1000).optional(),
});

// ─── POST /api/progress/weight — log weight ──────────────────
export const logWeightSchema = z.object({
  date: dateStrSchema.optional(),
  weightKg: z.number().min(30).max(300),
  notes: z.string().max(500).optional(),
});

// ─── POST /api/templates — save a session as a template ─────
export const createTemplateSchema = z.object({
  name: z.string().trim().min(1).max(60),
  // The exercise list is derived SERVER-SIDE from this session's real
  // sets — the client cannot fabricate a template payload.
  fromSessionId: z.string().min(1),
  // Optional subset: only these exercise ids from the session go into the
  // template (lets a user split one session into e.g. a Biceps + a Triceps
  // template). Omitted → all exercises, preserving the original behavior.
  exerciseIds: z.array(z.string().min(1)).min(1).max(20).optional(),
});

// ─── POST /api/templates/[id]/append — add session exercises to a template ─
export const appendToTemplateSchema = z.object({
  fromSessionId: z.string().min(1),
  exerciseIds: z.array(z.string().min(1)).min(1).max(20).optional(),
});

// ─── POST /api/templates/[id]/start — start session from it ─
export const startFromTemplateSchema = z.object({
  date: dateStrSchema.optional(),
});

// ─── PATCH /api/workout/[id]/sets — edit one logged set ──────
// All fields optional except setId: the client sends only what changed.
// rpe accepts null so the user can CLEAR an intensity they set by mistake.
// Same bounds as logSetSchema — editing a set must not be a way around the
// rules that logging one enforces.
export const updateSetSchema = z.object({
  setId: z.string().min(1),
  weight: z.number().positive().max(1000).optional(),
  reps: z.number().int().positive().max(200).optional(),
  rpe: z.number().int().min(1).max(5).nullable().optional(),
  isWarmup: z.boolean().optional(),
});

// ─── DELETE /api/workout/[id]/sets — remove one logged set ───
export const deleteSetSchema = z.object({
  setId: z.string().min(1),
});

// ─── PUT /api/templates/[id] — edit a saved template ─────────
// Unlike creation (server-derived from a session), editing accepts the
// full exercise list — but every entry is validated and the write is
// owner-scoped, so a user can only reshape their own template.
export const updateTemplateSchema = z.object({
  name: z.string().trim().min(1).max(60),
  exercises: z
    .array(
      z.object({
        exerciseId: z.string().min(1),
        name: z.string().min(1).max(120),
        muscleGroup: z.string().min(1).max(60),
        category: z.string().min(1).max(30),
        metValue: z.number().min(0).max(30),
        isCompound: z.boolean(),
        targetSets: z.number().int().min(1).max(10),
      })
    )
    .min(1, "A template needs at least one exercise")
    .max(20),
});

// ─── IANA timezone reported by the user's browser ───────────
// Shape + "can Intl format in it" — see isValidTimeZone for why a formatter,
// not a fixed list, is the test.
export const timezoneSchema = z
  .string()
  .max(64)
  .refine(isValidTimeZone, { message: "Unknown timezone" });

// ─── PUT /api/profile — update profile + recalculate targets ─
export const updateProfileSchema = z
  .object({
    weightKg: z.number().min(30).max(300).optional(),
    activityLevel: z
      .enum(["SEDENTARY", "LIGHT", "MODERATE", "ACTIVE", "VERY_ACTIVE"])
      .optional(),
    goal: z.enum(["LOSE_FAT", "GAIN_MUSCLE", "MAINTAIN", "RECOMP"]).optional(),
    dietaryType: z.enum(["VEG", "NON_VEG", "VEGAN", "EGGETARIAN"]).optional(),
    // The browser's zone, sent with the save. Only fills an account that has
    // no stored zone yet (see recalculateProfile). An unrecognised value is
    // dropped, never a 400 — a timezone string must not block a Settings save.
    timezone: timezoneSchema.optional().catch(undefined),
  })
  .refine(
    // timezone alone is not a profile change and must not trigger a recalc.
    (data) =>
      Object.entries(data).some(([key, v]) => key !== "timezone" && v !== undefined),
    { message: "At least one field must be provided" }
  );

// ─── PATCH /api/profile/preferences — preference-only update ─
// Deliberately NOT part of PUT /api/profile: that route reruns the calorie
// engine and rewrites nutrition targets, which a preference change must never
// do. Every field is optional so later preferences can join without a new
// route, but at least one must be present.
export const updatePreferencesSchema = z
  .object({
    timezone: timezoneSchema.optional(),
    // true → write the timezone ONLY if the account has none yet. The
    // background sync uses this so a stale request from a second device can
    // never replace a zone that is already stored.
    onlyIfUnset: z.boolean().optional(),
    // Compare-and-set for a deliberate change (the "you moved" prompt and the
    // Settings picker): replace the zone ONLY if it is still the one the user
    // was looking at (null = none stored). A screen that is out of date gets a
    // 409 instead of overwriting a newer choice made on another device.
    expectedTimezone: z.union([timezoneSchema, z.null()]).optional(),
    // Which AI reports the user gets (Settings → Coach check-ins).
    insightPlan: z.enum(["WEEKLY_AND_MONTHLY", "MONTHLY_ONLY"]).optional(),
  })
  .refine(
    // onlyIfUnset and expectedTimezone are write modes, not preferences.
    (data) =>
      Object.entries(data).some(
        ([key, v]) =>
          key !== "onlyIfUnset" && key !== "expectedTimezone" && v !== undefined
      ),
    { message: "At least one preference must be provided" }
  )
  .refine((data) => !(data.onlyIfUnset && data.expectedTimezone !== undefined), {
    message: "Use onlyIfUnset or expectedTimezone, not both",
  })
  // The timezone write modes only write the zone; mixing in another
  // preference would silently drop it.
  .refine(
    (data) =>
      data.insightPlan === undefined ||
      (data.onlyIfUnset === undefined && data.expectedTimezone === undefined),
    { message: "Change the report plan in its own request" }
  );

// ─── GET /api/progress/summary?range= — Progress page numbers ─
export const summaryRangeSchema = z.enum(["1M", "3M", "6M", "1Y", "ALL"]).catch("3M");

// ─── POST /api/insights/generate — write one AI report ────────
// Only the TYPE comes from the client; the period is always derived on the
// server from the user's calendar (a client can't pick arbitrary dates).
export const generateReportSchema = z.object({
  type: z.enum(["WEEK", "MONTH", "QUARTER", "YEAR"]),
  regenerate: z.boolean().optional(),
});

// ─── POST /api/share — create a share link for a template ────
// `kind` is fixed server-side (WORKOUT_TEMPLATE), never taken from the body.
// A provided title must be non-blank AFTER trimming — a whitespace-only
// title is meaningless and would otherwise fall back inconsistently; when
// omitted the server defaults to the template's own name.
export const createShareSchema = z.object({
  templateId: z.string().min(1),
  title: z.string().trim().min(1).max(120).optional(),
  expiresInDays: z.number().int().min(1).max(365).optional(),
});

// ─── POST /api/ai/parse-meal — AI meal parsing ───────────────
export const parseMealRequestSchema = z.object({
  text: z
    .string()
    .trim()
    .min(3, "Please describe your meal (at least 3 characters)")
    .max(1000),
  mealType: mealTypeSchema,
  date: dateStrSchema,
  // The browser's id for this action; a retry re-sends the same one, so a
  // lost response never logs the food twice (launch audit N8).
  requestId: z.string().uuid().optional(),
});

// ─── POST /api/ai/parse-workout — natural language workout ───
//
// 1500 chars is a real session described generously ("push day, bench 4 sets
// 40x12 50x10 55x8 55x8, incline db press 3x12 15, ..."), and it is also a
// latency control: the prompt carries the 155-name exercise catalog alongside
// this text, and the whole provider chain has ~8s before Vercel's ~10s wall.
export const parseWorkoutSchema = z.object({
  text: z
    .string()
    .trim()
    .min(3, "Please describe your workout (at least 3 characters)")
    .max(1500),
});

// ─── POST /api/workout/ai-import — commit a reviewed draft ───
//
// This route takes NO free text and never calls an LLM: the client sends back
// exercise ids the server itself resolved, plus numbers. Bounds are identical
// to logSetSchema on purpose — importing must not be a way around the rules
// that logging one set by hand enforces.
//
// clientRequestId is per SET (unique with session_id) so a retried import is a
// no-op instead of a second copy of the workout.
const aiImportSetSchema = z
  .object({
    weight: z.number().positive().max(1000).nullish(),
    reps: z.number().int().positive().max(200).nullish(),
    rpe: z.number().int().min(1).max(5).nullish(),
    isWarmup: z.boolean().default(false),
    clientRequestId: z.string().uuid(),
  })
  .refine((set) => set.weight != null || set.reps != null, {
    message: "A set needs a weight or a rep count",
  });

/** Total rows one import may create. Mirrors MAX_TOTAL_SETS in the parser. */
const MAX_IMPORT_SETS = 40;

/** Kept as a name for readability at the import call site; same rule. */
const realDateSchema = dateStrSchema;

export const aiImportSchema = z
  .object({
    // Identifies the whole import. Lands on the session this import CREATES,
    // so a retry finds its own first attempt instead of starting a second
    // session (the failure mode that only exists when finish is true).
    importId: z.string().uuid(),
    date: realDateSchema,
    durationMin: z.number().int().positive().max(1440).optional(),
    /** Also complete the session (computes the calorie burn). Off by default. */
    finish: z.boolean().default(false),
    notes: z.string().trim().max(1000).optional(),
    exercises: z
      .array(
        z.object({
          exerciseId: z.string().min(1),
          sets: z.array(aiImportSetSchema).min(1).max(12),
        })
      )
      .min(1)
      .max(15),
  })
  .refine(
    (body) =>
      body.exercises.reduce((total, e) => total + e.sets.length, 0) <=
      MAX_IMPORT_SETS,
    { message: `An import can contain at most ${MAX_IMPORT_SETS} sets` }
  )
  // Every set's idempotency key must be distinct WITHIN the request. Two sets
  // sharing one id would collide on (session_id, client_request_id) at insert
  // time, and the database is not where malformed input should first be
  // noticed — the house rule at the top of this file.
  .refine(
    (body) => {
      const ids = body.exercises.flatMap((e) =>
        e.sets.map((s) => s.clientRequestId)
      );
      return new Set(ids).size === ids.length;
    },
    { message: "Every set needs its own clientRequestId" }
  )
  .refine((body) => !body.finish || body.durationMin != null, {
    message: "Finishing a workout needs its duration",
    path: ["durationMin"],
  });

// ─── DELETE /api/account — permanent account deletion ────────
// Typed confirmation only. The exact string "DELETE" is required so a stray
// click / autofill cannot wipe an account. Feature is inert until
// ACCOUNT_DELETION_DATABASE_URL + private.delete_user_account are provisioned.
export const deleteAccountSchema = z.object({
  confirm: z.literal("DELETE"),
});

// ── Legal consent (banner for existing accounts) ─────────────────────────
// The client echoes the version of the Terms + Privacy Policy it displayed;
// the route compares it with the current one before recording agreement.
export const acceptLegalSchema = z.object({
  version: z.string().min(1).max(32),
});
