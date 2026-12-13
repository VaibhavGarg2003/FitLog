/**
 * Nutrition Hooks — TanStack Query
 * ═════════════════════════════════
 *
 * useMealsForDate() — fetches all meals for a date (nutrition page)
 * useLogFood()      — mutation to log a food item
 * useDeleteFood()   — mutation to remove a food item
 *
 * Both mutations invalidate the daily summary cache on success,
 * so the dashboard calorie ring updates automatically.
 */

"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api/api-fetch";
import { useOperationId } from "@/lib/hooks/use-operation-id";

interface MealFood {
  id: string;
  name: string;
  quantity: number;
  unit: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  isRestaurant: boolean;
  food?: {
    id: string;
    name: string;
    nameHindi?: string;
    defaultUnit: string;
    defaultGrams: number;
  };
}

interface MealEntry {
  id: string;
  mealType: "BREAKFAST" | "LUNCH" | "DINNER" | "SNACK";
  mealFoods: MealFood[];
}

export function useMealsForDate(date: string) {
  return useQuery<MealEntry[]>({
    queryKey: ["nutrition", "meals", date],
    queryFn: async () => {
      const res = await apiFetch(`/api/nutrition/daily?date=${date}&full=true`);
      if (!res.ok) throw new Error("Failed to fetch meals");
      return res.json();
    },
    // 2 minutes — kept fresh by mutation invalidation, not by a short timer.
    staleTime: 2 * 60 * 1000,
  });
}

export function useLogFood(date: string) {
  const queryClient = useQueryClient();
  // Same id for a retried save, so a lost response never logs the food twice.
  const operation = useOperationId();

  return useMutation({
    mutationFn: async (data: {
      foodId?: string;
      date: string;
      mealType: "BREAKFAST" | "LUNCH" | "DINNER" | "SNACK";
      quantityGrams?: number;
      isRestaurant?: boolean;
      // Custom food fields
      name?: string;
      quantity?: number;
      unit?: string;
      calories?: number;
      protein?: number;
      carbs?: number;
      fat?: number;
    }) => {
      const res = await apiFetch("/api/nutrition/log", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...data, requestId: operation.idFor(data) }),
      });
      if (!res.ok) throw new Error("Failed to log food");
      return res.json();
    },
    onSuccess: () => {
      operation.succeeded();
      // Invalidate both the meal list and daily summary caches
      // This makes the dashboard calorie ring update automatically
      queryClient.invalidateQueries({ queryKey: ["nutrition", "meals", date] });
      queryClient.invalidateQueries({ queryKey: ["nutrition", "daily", date] });
      // Progress averages / report freshness (refetched when next shown).
      queryClient.invalidateQueries({ queryKey: ["progress"] });
    },
  });
}

export function useDeleteFood(date: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (mealFoodId: string) => {
      // id in the URL, not a DELETE body — proxies/caches may drop DELETE
      // bodies, and a resource identifier belongs in the path anyway.
      const res = await apiFetch(
        `/api/nutrition/log/${encodeURIComponent(mealFoodId)}`,
        { method: "DELETE" }
      );
      if (!res.ok) throw new Error("Failed to delete food");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["nutrition", "meals", date] });
      queryClient.invalidateQueries({ queryKey: ["nutrition", "daily", date] });
      // Progress averages / report freshness (refetched when next shown).
      queryClient.invalidateQueries({ queryKey: ["progress"] });
    },
  });
}
