/**
 * POST /api/account/consent — agree to the current Terms + Privacy Policy
 *
 * Used by the notice banner (components/legal/legal-update-banner.tsx) for
 * people who already have an account: those who signed up before the
 * documents existed, and everyone again after LEGAL_VERSION is bumped. New
 * users agree during onboarding instead.
 *
 * The client sends the version it SHOWED the user. If that is not the
 * current one (a deploy happened while the tab was open) the request is
 * refused: recording agreement to a document the user never saw would make
 * the record worthless.
 */

import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getAuthUserId } from "@/lib/supabase/server";
import { recordLegalAcceptance } from "@/lib/repositories/profile.repository";
import { acceptLegalSchema } from "@/lib/validators/api.schema";
import { ConflictError, handleRouteError } from "@/lib/utils/errors";
import { LEGAL_VERSION } from "@/lib/legal/config";

export async function POST(request: NextRequest) {
  try {
    const userId = await getAuthUserId();
    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
    }

    const parsed = acceptLegalSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Invalid request",
          details: z.flattenError(parsed.error).fieldErrors,
        },
        { status: 400 }
      );
    }

    if (parsed.data.version !== LEGAL_VERSION) {
      throw new ConflictError(
        "The terms changed while this page was open. Reload and read the latest version."
      );
    }

    const recorded = await recordLegalAcceptance(userId, LEGAL_VERSION);
    if (!recorded) {
      // No profile row yet: onboarding is where consent is given.
      throw new ConflictError("Finish setting up your profile first.");
    }

    return NextResponse.json({ accepted: true, version: LEGAL_VERSION });
  } catch (error) {
    return handleRouteError(error, "POST /api/account/consent");
  }
}
