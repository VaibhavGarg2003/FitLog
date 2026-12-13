/**
 * GET /api/account/export — download everything the app holds about you
 *
 * Returns one JSON file as an attachment (Settings → Your data). The body is
 * streamed section by section — see lib/services/account-export.service.ts
 * for why.
 *
 * ORDER OF CHECKS: sign-in → rate limit → read the access token → respond.
 * The shared-links section is fetched from the Django service with that
 * token. Cookies can only be read while the request is open, so the token is
 * read HERE, before the streaming response begins; the Django call itself
 * then runs alongside the export without holding it up.
 */

import { NextResponse } from "next/server";
import { getAccessToken, getAuthUserId } from "@/lib/supabase/server";
import { checkAccountExportLimit } from "@/lib/middleware/rate-limit";
import { djangoFetchWithToken } from "@/lib/services/django.service";
import {
  buildAccountExport,
  exportToStream,
  type SharedLinksResult,
} from "@/lib/services/account-export.service";
import { handleRouteError } from "@/lib/utils/errors";
import { localDateStr } from "@/lib/utils/local-date";

// A large account reads many pages; the sharing service may also be waking.
export const maxDuration = 60;

/** How long to wait for the sharing service before exporting without it. */
const SHARED_LINKS_TIMEOUT_MS = 20_000;

const SHARED_LINKS_UNAVAILABLE =
  "The sharing service did not answer in time. Your shared links are listed in Settings → Shared links.";

/**
 * This user's shared links, from the Django service.
 *
 * NEVER REJECTS: the export must not fail because a second service is asleep
 * (Render's free tier sleeps after 15 minutes). On any failure the file says
 * so in plain words instead.
 */
async function loadSharedLinks(token: string | null): Promise<SharedLinksResult> {
  if (!token) return { available: false, note: SHARED_LINKS_UNAVAILABLE };

  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const result = await Promise.race([
      djangoFetchWithToken("/api/share-links/", token),
      new Promise<null>((resolve) => {
        timer = setTimeout(() => resolve(null), SHARED_LINKS_TIMEOUT_MS);
      }),
    ]);
    if (!result || !result.ok) {
      return { available: false, note: SHARED_LINKS_UNAVAILABLE };
    }
    return { available: true, links: result.data };
  } catch {
    return { available: false, note: SHARED_LINKS_UNAVAILABLE };
  } finally {
    clearTimeout(timer);
  }
}

export async function GET() {
  try {
    const userId = await getAuthUserId();
    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const rateLimit = await checkAccountExportLimit(userId);
    if (rateLimit.limited) {
      return NextResponse.json(
        {
          error: "You have downloaded your data several times in the last hour. Please try again later.",
          resetAt: rateLimit.resetAt,
        },
        { status: 429 }
      );
    }

    // Awaited (cookies), then the Django call is started but NOT awaited.
    const token = await getAccessToken();
    const chunks = buildAccountExport(userId, { sharedLinks: loadSharedLinks(token) });

    return new Response(exportToStream(chunks, "GET /api/account/export"), {
      status: 200,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="fitlog-export-${localDateStr()}.json"`,
        // Personal data: never stored by a shared cache or the browser cache.
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    return handleRouteError(error, "GET /api/account/export");
  }
}
