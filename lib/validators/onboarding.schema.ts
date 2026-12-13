/**
 * Onboarding Validation Schema (Zod)
 * ═══════════════════════════════════
 *
 * WHAT IS ZOD?
 * ────────────
 * A TypeScript-first validation library. You define a "schema"
 * that describes the expected shape + constraints of your data.
 * Zod validates at RUNTIME (unlike TypeScript which validates at COMPILE time).
 *
 * WHY BOTH ZOD AND TYPESCRIPT?
 * ────────────────────────────
 * TypeScript trusts what you tell it. If the API receives { age: "hello" },
 * TypeScript thinks it's a number because the type says so. It won't catch this.
 * Zod actually checks the value at runtime and throws a clear error.
 *
 * SHARED BETWEEN:
 * ───────────────
 * - Client: form validation (shows errors instantly as user types)
 * - Server: API route validation (rejects invalid data before touching DB)
 *
 * ─────────────────────────────────────────────────────────────────
 * STEP 3 UPDATE (July 7, 2026):
 * Step 4 schema expanded with targetWeightKg and timelineMonths.
 * These allow the engine to calculate a deficit from a real goal
 * instead of using static preset buttons.
 * ─────────────────────────────────────────────────────────────────
 */

import { z } from "zod";
import { ageOn, isValidTimeZone } from "@/lib/utils/local-date";
import { MAX_AGE, MIN_AGE } from "@/lib/legal/config";

/** True for a YYYY-MM-DD string that names a day that actually exists. */
function isCalendarDay(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const time = Date.parse(`${value}T00:00:00Z`);
  return !Number.isNaN(time) && new Date(time).toISOString().slice(0, 10) === value;
}

/** Today's date in the zone furthest ahead (UTC+14), as YYYY-MM-DD. */
function latestCalendarDayOnEarth(now: Date = new Date()): string {
  return new Date(now.getTime() + 14 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

// ── Step 1: Identity ─────────────────────────────
export const step1Schema = z.object({
  name: z
    .string()
    .min(2, "Name must be at least 2 characters")
    .max(50, "Name must be under 50 characters"),
  dateOfBirth: z
    .string()
    // Calendar day only. The date input always sends YYYY-MM-DD, and the
    // server computes age with pure calendar math (ageOn) that needs exactly
    // this shape — "05/10/1998" would be ambiguous anyway.
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Enter your date of birth")
    // Adults only (MIN_AGE, see lib/legal/config.ts for why it is 18).
    //
    // This schema runs in the browser and on the server BEFORE the user's
    // time zone is known, so it cannot know their exact calendar day. It
    // measures against the latest day it could be anywhere on Earth (UTC+14),
    // which never rejects someone on their real birthday. The exact check, on
    // the user's own day, is in completeOnboarding (profile.service.ts).
    .refine((val) => {
      // Every check runs even after an earlier one fails, and ageOn throws on
      // a shape it cannot read. A real calendar day only ("2001-02-31" is not).
      if (!isCalendarDay(val)) return false;
      const age = ageOn(val, latestCalendarDayOnEarth());
      return age >= MIN_AGE && age <= MAX_AGE;
    }, `You must be at least ${MIN_AGE} years old to use FitLog`),
  sex: z.enum(["MALE", "FEMALE"]),
  // The user's time zone. Pre-filled from the device and shown so it can be
  // corrected; absent until the user changes it (the device's zone is used).
  // Asked in Step 1 because the Step 4 preview computes age on this zone's day.
  timezone: z
    .string()
    .max(64)
    .refine(isValidTimeZone, { message: "Pick a time zone from the list" })
    .optional(),
  // Consent to the Terms and Privacy Policy, including processing the
  // health-related data the next steps ask for. `literal(true)`: an unticked
  // box, a missing field and `false` are all the same refusal. Asked here, not
  // on the sign-up form, because "Continue with Google" never shows that form.
  acceptedLegal: z.literal(true, {
    error: "Please agree to the Terms and Privacy Policy to continue",
  }),
  // The version of the documents shown when the box was ticked. The server
  // records agreement only if it is the CURRENT version (api/onboarding), so
  // a wizard left open across a policy update cannot agree to documents the
  // person never saw. Optional here only so older saved progress still parses.
  legalVersion: z.string().max(20).optional(),
});

// ── Step 2: Body Measurements ────────────────────
export const step2Schema = z.object({
  weightKg: z
    .number()
    .min(30, "Weight must be at least 30 kg")
    .max(300, "Weight must be under 300 kg"),
  heightCm: z
    .number()
    .min(100, "Height must be at least 100 cm")
    .max(250, "Height must be under 250 cm"),
});

// ── Step 3: Activity Level ───────────────────────
export const step3Schema = z.object({
  activityLevel: z.enum([
    "SEDENTARY",
    "LIGHT",
    "MODERATE",
    "ACTIVE",
    "VERY_ACTIVE",
  ]),
});

// ── Step 4: Fitness Goal ─────────────────────────
// Updated in Step 3: now includes target weight and timeline.
// The goal enum is still stored for the engine's protein multiplier lookup.
// targetWeightKg + timelineMonths are used by calculateGoalFromTimeline().
export const step4Schema = z.object({
  goal: z.enum(["LOSE_FAT", "GAIN_MUSCLE", "MAINTAIN", "RECOMP"]),
  targetWeightKg: z
    .number()
    .min(30, "Target weight must be at least 30 kg")
    .max(300, "Target weight must be under 300 kg")
    .optional(),
  timelineMonths: z
    .number()
    .min(1, "Timeline must be at least 1 month")
    .max(24, "Timeline must be under 24 months")
    .optional(),
});

// ── Step 5: Preferences ──────────────────────────
export const step5Schema = z.object({
  dietaryType: z.enum(["VEG", "NON_VEG", "VEGAN", "EGGETARIAN"]),
  strictness: z.enum(["RELAXED", "MODERATE", "STRICT"]).default("MODERATE"),
  unitSystem: z.enum(["METRIC", "IMPERIAL"]).default("METRIC"),
  // AI coach reports: weekly + monthly (default) or monthly only. Monthly,
  // quarterly and yearly reviews are for everyone.
  insightPlan: z.enum(["WEEKLY_AND_MONTHLY", "MONTHLY_ONLY"]).default("WEEKLY_AND_MONTHLY"),
});

// ── Combined: Full onboarding form ───────────────
export const onboardingSchema = step1Schema
  .merge(step2Schema)
  .merge(step3Schema)
  .merge(step4Schema)
  .merge(step5Schema);

// TypeScript type derived from the Zod schema.
// This ensures the form type and validation schema are ALWAYS in sync.
// If you add a field to the schema, TypeScript forces you to handle it everywhere.
export type OnboardingFormData = z.infer<typeof onboardingSchema>;

// Individual step types
export type Step1Data = z.infer<typeof step1Schema>;
export type Step2Data = z.infer<typeof step2Schema>;
export type Step3Data = z.infer<typeof step3Schema>;
export type Step4Data = z.infer<typeof step4Schema>;
export type Step5Data = z.infer<typeof step5Schema>;
