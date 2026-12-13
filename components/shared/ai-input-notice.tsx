/**
 * AI Input Notice — shown under every box whose text is sent to an AI
 * ═══════════════════════════════════════════════════════════════════
 *
 * The meal box and the workout box send exactly what the user types to an
 * outside AI provider. People should learn that at the moment they are about
 * to type, not from a policy page they may never open — so the notice sits
 * right under the box, with a link to the detail.
 *
 * (Coach reports have their own, longer notice: AiDataNotice in
 * insight-plan.tsx, because what is sent there is a summary, not typed text.)
 *
 * The provider names come from lib/legal/config.ts, the same list the
 * Privacy Policy prints, so the two cannot disagree.
 */

import Link from "next/link";
import { AI_PROVIDERS } from "@/lib/legal/config";
import { cn } from "@/lib/utils/cn";

const PROVIDER_LIST = new Intl.ListFormat("en", { type: "disjunction" }).format(
  AI_PROVIDERS
);

export function AiInputNotice({ className }: { className?: string }) {
  return (
    <p className={cn("text-[11px] text-text-muted leading-relaxed", className)}>
      🔒 What you type here is sent to an AI service ({PROVIDER_LIST}) to be
      read. Your name and email are not sent. Please leave out personal
      details.{" "}
      <Link href="/privacy#ai" className="text-accent hover:underline">
        How AI is used
      </Link>
    </p>
  );
}
