/**
 * Onboarding schema — the age gate and the consent box
 *
 * Two rules with legal weight, so they get their own file:
 *   • adults only (MIN_AGE in lib/legal/config.ts)
 *   • no account without agreeing to the Terms and Privacy Policy
 */

import { afterEach, describe, it, expect, vi } from "vitest";
import { onboardingSchema, step1Schema } from "./onboarding.schema";

const step1 = {
  name: "Aman",
  sex: "MALE" as const,
  dateOfBirth: "1998-05-10",
  acceptedLegal: true as const,
};

describe("age gate (adults only)", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  /** Parse a date of birth with the clock fixed at 2026-11-12 10:00 UTC. */
  function parseBornOn(dateOfBirth: string) {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-11-12T10:00:00Z"));
    return step1Schema.safeParse({ ...step1, dateOfBirth });
  }

  it("accepts someone who turned 18 today or earlier", () => {
    expect(parseBornOn("2008-11-12").success).toBe(true);
    expect(parseBornOn("1990-01-01").success).toBe(true);
  });

  it("rejects under-18s, with a message that says why", () => {
    const result = parseBornOn("2008-11-14");
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0].message).toContain("18");
    }
    // 14 years old: allowed under the old 13+ rule, not any more.
    expect(parseBornOn("2012-05-10").success).toBe(false);
  });

  // The schema cannot know the user's zone, so it measures against the
  // latest day anywhere on Earth: 10:00 UTC is already the 13th at UTC+14.
  // The exact check, on the user's own day, is in completeOnboarding.
  it("allows one day of slack for zones ahead of UTC", () => {
    expect(parseBornOn("2008-11-13").success).toBe(true);
  });

  it("rejects impossible ages", () => {
    expect(parseBornOn("1890-01-01").success).toBe(false);
  });

  it("rejects a well-formed date that does not exist, without throwing", () => {
    expect(parseBornOn("1998-02-31").success).toBe(false);
    expect(parseBornOn("1998-13-01").success).toBe(false);
    // A badly shaped value reaches the age check too (every check runs).
    expect(() => parseBornOn("05/10/1998")).not.toThrow();
    expect(parseBornOn("05/10/1998").success).toBe(false);
  });
});

describe("consent box", () => {
  const { acceptedLegal: _accepted, ...withoutConsent } = step1;
  void _accepted;

  it("requires the box to be ticked: missing and false are both refusals", () => {
    expect(step1Schema.safeParse(withoutConsent).success).toBe(false);
    expect(step1Schema.safeParse({ ...withoutConsent, acceptedLegal: false }).success).toBe(false);
    expect(step1Schema.safeParse({ ...withoutConsent, acceptedLegal: "true" }).success).toBe(false);
    expect(step1Schema.safeParse(step1).success).toBe(true);
  });

  it("names the documents in the error", () => {
    const result = step1Schema.safeParse(withoutConsent);
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.flatten().fieldErrors.acceptedLegal?.[0]).toMatch(/Terms/);
    }
  });

  // The server validates the FULL payload with this schema, so a request
  // crafted without the field cannot create a profile.
  it("is part of the full payload the server validates", () => {
    const rest = {
      weightKg: 70,
      heightCm: 175,
      activityLevel: "MODERATE" as const,
      goal: "MAINTAIN" as const,
      dietaryType: "VEG" as const,
    };
    expect(onboardingSchema.safeParse({ ...withoutConsent, ...rest }).success).toBe(false);
    expect(onboardingSchema.safeParse({ ...step1, ...rest }).success).toBe(true);
  });
});
