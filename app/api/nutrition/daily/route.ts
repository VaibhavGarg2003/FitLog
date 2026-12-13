/**
 * GET /api/nutrition/daily?date=2026-07-07
 * GET /api/nutrition/daily?date=2026-07-07&full=true
 *
 * Without ?full=true → Returns daily nutrition totals for the dashboard
 *   calorie ring. Used by useDailySummary hook.
 *
 * With ?full=true → Returns full meal entries with individual food items.
 *   Used by useMealsForDate hook (nutrition page meal sections).
 *
 * WHY SAME ENDPOINT?
 * ──────────────────
 * Both the dashboard (summary) and nutrition page (full list) need
 * data for the same date. A single endpoint with a mode flag avoids
 * duplicating the auth check and date parsing logic.
 */

import { NextRequest, NextResponse } from "next/server";
import { getAuthUserId } from "@/lib/supabase/server";
import { getDailyTotals, getMealsForDate } from "@/lib/services/nutrition.service";
import { handleRouteError } from "@/lib/utils/errors";
import { userToday } from "@/lib/services/user-calendar.service";
import { dateStrSchema } from "@/lib/validators/api.schema";
import { validate } from "@/lib/utils/route-guards";

export async function GET(request: NextRequest) {
  try {
    // 1. Auth check
    const userId = await getAuthUserId();
    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // 2. Get date and mode from query params
    const { searchParams } = new URL(request.url);
    // Fallback: the user's day in their saved zone. (Was the server's UTC day
    // via toISOString — the banned midnight bug, CONTEXT.md.)
    const requested = searchParams.get("date");
    if (requested !== null) {
      const valid = validate(dateStrSchema, requested, "Invalid date");
      if (!valid.ok) return valid.response;
    }
    const date = requested || (await userToday(userId));
    const full = searchParams.get("full") === "true";

    // 3. Return full meal entries (nutrition page) or just totals (dashboard)
    if (full) {
      // Full mode: return MealEntry[] with MealFood items nested
      const meals = await getMealsForDate(userId, date);
      return NextResponse.json(meals);
    } else {
      // Summary mode: return aggregated totals only
      const totals = await getDailyTotals(userId, date);
      return NextResponse.json(totals);
    }
  } catch (error) {
    return handleRouteError(error, "GET /api/nutrition/daily");
  }
}

