/**
 * Health Notice — shown wherever the app hands out calorie targets
 * ════════════════════════════════════════════════════════════════
 *
 * The engine's safety guards (calorie floor, loss-rate limit, gain ceiling)
 * are tuned for healthy adults. "Safe" there means "within general
 * guidelines", not "medically suitable for you". The people for whom general
 * guidelines are wrong need to hear that next to the number, not only in the
 * Terms — so this line sits under the plan in onboarding and under the
 * targets in Settings, and links to the full section.
 */

import Link from "next/link";
import { cn } from "@/lib/utils/cn";

export function HealthNotice({ className }: { className?: string }) {
  return (
    <p className={cn("text-[11px] text-text-muted leading-relaxed", className)}>
      These are general estimates for healthy adults, not medical advice. Check
      with a doctor first if you are pregnant or breastfeeding, have or have had
      an eating disorder, or have a medical condition.{" "}
      <Link href="/terms#health" className="text-accent hover:underline">
        More
      </Link>
    </p>
  );
}
