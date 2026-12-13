"use client";

import { useState } from "react";
import Link from "next/link";
import { APP_NAME } from "@/lib/utils/constants";
import { LEGAL_VERSION, MIN_AGE } from "@/lib/legal/config";
import { useOnboardingStore } from "@/stores/onboarding-store";
import { step1Schema } from "@/lib/validators/onboarding.schema";
import { cn } from "@/lib/utils/cn";
import { useDeviceTimeZone } from "@/components/shared/timezone-provider";
import { TimezoneSelect } from "@/components/shared/timezone-select";

export function Step1Identity() {
  const { formData, updateFormData, nextStep } = useOnboardingStore();
  const [errors, setErrors] = useState<Record<string, string>>({});
  // Browser-only read — the server has no idea what zone this device is in.
  const detectedZone = useDeviceTimeZone();

  // Agreement counts only for the documents as they are now: progress saved
  // before a Terms/Privacy update shows the box unticked again.
  const acceptedCurrent =
    formData.acceptedLegal === true && formData.legalVersion === LEGAL_VERSION;

  function handleNext() {
    const validation = step1Schema.safeParse({
      name: formData.name,
      dateOfBirth: formData.dateOfBirth,
      sex: formData.sex,
      timezone: formData.timezone,
      acceptedLegal: acceptedCurrent ? true : undefined,
      legalVersion: formData.legalVersion,
    });

    if (!validation.success) {
      const fieldErrors = validation.error.flatten().fieldErrors;
      const mapped: Record<string, string> = {};
      for (const [key, msgs] of Object.entries(fieldErrors)) {
        if (msgs?.[0]) mapped[key] = msgs[0];
      }
      setErrors(mapped);
      return;
    }

    setErrors({});
    nextStep();
  }

  return (
    <div className="space-y-6 lg:space-y-8">
      {/* Name + DOB side-by-side on laptop */}
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 sm:gap-6">
        <div>
          <label className="block text-sm font-medium text-text-secondary mb-2">
            What should we call you?
          </label>
          <input
            id="onboarding-name"
            type="text"
            placeholder="Your name"
            value={formData.name || ""}
            onChange={(e) => updateFormData({ name: e.target.value })}
            className={cn(
              "w-full px-4 py-3 bg-background border rounded-xl text-text-primary placeholder:text-text-muted",
              "focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary",
              "transition-all",
              errors.name ? "border-red-500" : "border-border"
            )}
          />
          {errors.name && (
            <p className="mt-1 text-sm text-red-400">{errors.name}</p>
          )}
        </div>

        <div>
          <label className="block text-sm font-medium text-text-secondary mb-2">
            Date of Birth
          </label>
          <input
            id="onboarding-dob"
            type="date"
            value={formData.dateOfBirth || ""}
            onChange={(e) => updateFormData({ dateOfBirth: e.target.value })}
            className={cn(
              "w-full px-4 py-3 bg-background border rounded-xl text-text-primary",
              "focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary",
              "transition-all [color-scheme:dark]",
              errors.dateOfBirth ? "border-red-500" : "border-border"
            )}
          />
          {errors.dateOfBirth && (
            <p className="mt-1 text-sm text-red-400">{errors.dateOfBirth}</p>
          )}
        </div>
      </div>

      {/* Biological Sex */}
      <div>
        <label className="block text-sm font-medium text-text-secondary mb-2">
          Biological Sex
        </label>
        <p className="text-xs text-text-muted mb-3">
          Used for accurate BMR calculation. This affects calorie targets.
        </p>
        <div className="grid grid-cols-2 gap-3 lg:gap-4">
          {(["MALE", "FEMALE"] as const).map((sex) => (
            <button
              key={sex}
              type="button"
              id={`onboarding-sex-${sex.toLowerCase()}`}
              onClick={() => updateFormData({ sex })}
              className={cn(
                "p-4 lg:p-6 rounded-xl border-2 text-center font-medium transition-all duration-200",
                formData.sex === sex
                  ? "border-primary bg-primary/10 text-primary"
                  : "border-border bg-background text-text-secondary hover:border-text-muted"
              )}
            >
              <span className="text-2xl lg:text-3xl block mb-1">
                {sex === "MALE" ? "♂" : "♀"}
              </span>
              {sex === "MALE" ? "Male" : "Female"}
            </button>
          ))}
        </div>
        {errors.sex && (
          <p className="mt-2 text-sm text-red-400">{errors.sex}</p>
        )}
      </div>

      {/* Time zone — pre-filled from the device, shown so it can be fixed */}
      <div>
        <label
          htmlFor="onboarding-timezone"
          className="block text-sm font-medium text-text-secondary mb-2"
        >
          Time zone
        </label>
        <p className="text-xs text-text-muted mb-3">
          Detected from this device. It decides which day your logs and
          reports fall on — change it only if it&apos;s wrong.
        </p>
        <TimezoneSelect
          id="onboarding-timezone"
          value={formData.timezone ?? detectedZone ?? ""}
          include={[detectedZone]}
          onChange={(timezone) => updateFormData({ timezone })}
        />
        {errors.timezone && (
          <p className="mt-1 text-sm text-red-400">{errors.timezone}</p>
        )}
      </div>

      {/* Consent — Terms + Privacy Policy, and the health details the next
          steps ask for. Never pre-ticked: consent has to be an action. It sits
          here rather than on the sign-up form so that people who arrive via
          "Continue with Google" (and never see that form) are asked too. */}
      <div>
        <label
          htmlFor="onboarding-accept-legal"
          className={cn(
            "flex items-start gap-3 rounded-xl border p-4 cursor-pointer transition-colors",
            errors.acceptedLegal
              ? "border-red-500"
              : acceptedCurrent
                ? "border-primary bg-primary/5"
                : "border-border"
          )}
        >
          <input
            id="onboarding-accept-legal"
            type="checkbox"
            checked={acceptedCurrent}
            onChange={(e) =>
              // `undefined`, not `false`: the field's type is the literal `true`.
              updateFormData(
                e.target.checked
                  ? { acceptedLegal: true, legalVersion: LEGAL_VERSION }
                  : { acceptedLegal: undefined, legalVersion: undefined }
              )
            }
            className="mt-0.5 h-5 w-5 shrink-0 accent-primary"
          />
          <span className="text-sm text-text-secondary leading-relaxed">
            I am {MIN_AGE} or older. I agree to the{" "}
            <Link href="/terms" target="_blank" className="text-accent hover:underline">
              Terms
            </Link>{" "}
            and{" "}
            <Link href="/privacy" target="_blank" className="text-accent hover:underline">
              Privacy Policy
            </Link>
            , and I consent to {APP_NAME} storing and processing the health and
            fitness details I enter (such as my weight, meals and workouts) to
            run the app. {APP_NAME} is not medical advice.
          </span>
        </label>
        {errors.acceptedLegal && (
          <p className="mt-1 text-sm text-red-400">{errors.acceptedLegal}</p>
        )}
      </div>

      <button
        type="button"
        onClick={handleNext}
        className="w-full sm:w-auto sm:min-w-[12rem] sm:ml-auto sm:flex py-3 px-8 bg-primary text-background font-semibold rounded-xl hover:bg-primary/90 transition-colors"
      >
        Continue
      </button>
    </div>
  );
}
