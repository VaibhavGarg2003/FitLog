/**
 * Progress Hooks — TanStack Query
 * ════════════════════════════════
 *
 * useProgressData() — fetches weight history + progress stats
 * useLogWeight()    — mutation to log today's weight
 */

"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api/api-fetch";

interface ProgressData {
  history: { date: string; weightKg: number; notes?: string }[];
  currentWeight: number | null;
  startWeight: number | null;
  totalChange: number | null;
  logCount: number;
  canUseAdaptiveTDEE: boolean;
  activeGoal: {
    targetValue: number;
    targetDate: string;
    startValue: number;
    startDate: string;
  } | null;
  // Completed sessions from the last 7 days (newest first).
  recentWorkouts: {
    id: string;
    date: string;
    durationMin: number | null;
    caloriesBurnedLow: number | null;
    caloriesBurnedHigh: number | null;
    totalSets: number;
    exercises: string[];
  }[];
}

export function useProgressData() {
  return useQuery<ProgressData>({
    queryKey: ["progress", "weight"],
    queryFn: async () => {
      const res = await apiFetch("/api/progress/weight");
      if (!res.ok) throw new Error("Failed to fetch progress");
      return res.json();
    },
    staleTime: 60 * 1000, // 1 minute — weight doesn't change frequently
  });
}

export function useLogWeight() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: {
      weightKg: number;
      date?: string;
      notes?: string;
    }) => {
      const res = await apiFetch("/api/progress/weight", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!res.ok) throw new Error("Failed to log weight");
      return res.json();
    },
    onSuccess: () => {
      // All of ["progress"]: the weight list, the range summary and the AI
      // report cards (a weigh-in can make a saved report "Outdated").
      queryClient.invalidateQueries({ queryKey: ["progress"] });
      // The profile response carries latestWeighIn — the dashboard goal
      // card's current weight — so it must refresh too.
      queryClient.invalidateQueries({ queryKey: ["profile"] });
    },
  });
}
