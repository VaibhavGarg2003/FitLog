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

    // The address, for tidying the invite list afterwards (best effort).
    const email = await accountEmail(userId, supabase);

    // One database transaction (private.delete_user_account, db/roles/007):
    // writes the legally required registration record (kept 180 days,
    // Privacy §6) AND deletes the account. They commit together or not at
    // all, so no failure or retry can leave a deleted account unrecorded.
    await deleteUserAccount(userId);

    // The account is gone. What follows is tidying: it must not turn a
    // successful deletion into an error the browser would show.
    if (email) {
      // The invite list holds the address too; a deleted account's must go.
      await removeBetaInvite(email).catch((error) =>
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

/** The account's email: from the FitLog profile, or from the login. Null if unknown. */
async function accountEmail(
  userId: string,
  supabase: Awaited<ReturnType<typeof createClient>>
): Promise<string | null> {
  const fromProfile = await findRegistrationDetails(userId);
  if (fromProfile) return fromProfile.email;
  const { data } = await supabase.auth.getUser().catch(() => ({ data: { user: null } }));
  return data.user?.email ?? null;
}
