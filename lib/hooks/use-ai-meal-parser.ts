/**
 * AI Meal Parser Hook — Client-Side Mutation
 * ═══════════════════════════════════════════
 *
 * HOW IT CONNECTS:
 * ────────────────
 * This hook → POST /api/ai/parse-meal → ai.service.parseMealText()
 * → runWithFallback() → Gemini/Groq/OpenRouter
 * → logFoodItem()/logCustomFood() (Step 3)
 *
 * CACHE INVALIDATION:
 * ───────────────────
 * After AI logs foods, it invalidates the same cache keys as manual logging:
 * - ["nutrition", "meals", date] → meal sections refresh
 * - ["nutrition", "daily", date] → calorie ring refreshes
 */

"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api/api-fetch";
import { useOperationId } from "@/lib/hooks/use-operation-id";

interface ParseMealInput {
  text: string;
  mealType: "BREAKFAST" | "LUNCH" | "DINNER" | "SNACK";
  date: string;
}

interface LoggedItem {
  name: string;
  quantity: number;
  calories: number;
  matched: boolean;
}

interface ParseMealResult {
  logged: LoggedItem[];
  provider: string | null;
  totalCalories: number;
  /** A retry of a meal that was already logged: nothing new was added. */
  alreadyLogged?: boolean;
}

export function useAIMealParser(date: string) {
  const queryClient = useQueryClient();
  // Same id for a retried meal, so a lost response never logs it twice.
  const operation = useOperationId();

  return useMutation({
    mutationFn: async (input: ParseMealInput): Promise<ParseMealResult> => {
      const res = await apiFetch("/api/ai/parse-meal", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...input, requestId: operation.idFor(input) }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || "AI parsing failed");
      }

      return data;
    },
    onSuccess: () => {
      operation.succeeded();
      // Invalidate the same caches as manual food logging (Step 3 pattern)
      // This ensures the CalorieRing, MacroBars, and MealSections all
      // update immediately after AI logs food.
      queryClient.invalidateQueries({
        queryKey: ["nutrition", "meals", date],
      });
      queryClient.invalidateQueries({
        queryKey: ["nutrition", "daily", date],
      });
      // Progress averages / report freshness (refetched when next shown).
      queryClient.invalidateQueries({ queryKey: ["progress"] });
    },
  });
}
