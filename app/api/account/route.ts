/**
 * GET    /api/account — whether account deletion is provisioned (env only)
 * DELETE /api/account — permanently delete the authenticated user's account
 *
 * Deletion requires `{ confirm: "DELETE" }`, calls private.delete_user_account
 * via the fitlog_deleter client, then signs the user out server-side.
 * Deleting auth.users does NOT invalidate an already-issued JWT until expiry,
 * so the sign-out is mandatory, not cosmetic.
 *
 * Feature is inert until ACCOUNT_DELETION_DATABASE_URL is set and
 * db/roles/002_delete_user_account.sql has been applied as postgres.
 */

import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createClient, getAuthUserId } from "@/lib/supabase/server";
import {
  deleteUserAccount,
  findRegistrationDetails,
  isAccountDeletionProvisioned,
  recordAccountDeletion,
  withdrawAccountDeletionRecord,
} from "@/lib/repositories/account.repository";
import { deleteAccountSchema } from "@/lib/validators/api.schema";
import { handleRouteError } from "@/lib/utils/errors";
import { removeBetaInvite } from "@/lib/repositories/beta-invite.repository";

export async function GET() {
  try {
    const userId = await getAuthUserId();
    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    return NextResponse.json({
      deletionAvailable: isAccountDeletionProvisioned(),
    });
  } catch (error) {
    return handleRouteError(error, "GET /api/account");
  }
}

export async function DELETE(request: NextRequest) {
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

    const parsed = deleteAccountSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Confirmation required",
          details: z.flattenError(parsed.error).fieldErrors,
        },
        { status: 400 }
      );
    }

    const supabase = await createClient();

    // ORDER MATTERS (Codex review, launch round 2):
    // 1. Write the legally required registration record FIRST (kept 180 days,
    //    Privacy §6). If that fails, nothing has been deleted yet.
    // 2. Delete the account. If THAT fails, withdraw the record again, so a
    //    living account never carries a deletion record.
    // A retry repeats both steps safely: the record is keyed by user id.
    const registration = await registrationDetails(userId, supabase);
    if (registration) await recordAccountDeletion(userId, registration);
    try {
      await deleteUserAccount(userId);
    } catch (error) {
      await withdrawAccountDeletionRecord(userId).catch(() => {});
      throw error;
    }

    // The account is gone. What follows is tidying: it must not turn a
    // successful deletion into an error the browser would show.
    if (registration) {
      // The invite list holds the address too; a deleted account's must go.
      await removeBetaInvite(registration.email).catch((error) =>
        console.error("[account] invite cleanup failed:", error)
      );
    }
    // Mandatory: JWT remains valid until expiry even after auth.users is gone.
    await supabase.auth.signOut().catch(() => {});

    return NextResponse.json({ deleted: true });
  } catch (error) {
    return handleRouteError(error, "DELETE /api/account");
  }
}

/**
 * The details to keep after deletion: from the FitLog users row, or — for
 * someone who signed up but never finished onboarding — from their login.
 */
async function registrationDetails(
  userId: string,
  supabase: Awaited<ReturnType<typeof createClient>>
): Promise<{ email: string; name: string | null; createdAt: Date } | null> {
  const fromProfile = await findRegistrationDetails(userId);
  if (fromProfile) return fromProfile;

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user?.email) return null;
  const metadata = user.user_metadata as { full_name?: string; name?: string } | undefined;
  return {
    email: user.email,
    name: metadata?.full_name ?? metadata?.name ?? null,
    createdAt: new Date(user.created_at),
  };
}
