"use client";

/**
 * Goal Card (Settings)
 * ════════════════════
 *
 * Shows the user's active weight goal (target weight + date) and lets them
 * set / change / remove it. Reads `activeGoal` from the profile query (added
 * to GET /api/profile), writes via POST/DELETE /api/goals, then invalidates
 * the profile cache so the Dashboard goal card updates too. The route also
 * recalculates the calorie targets for the new goal, so the same refetch
 * refreshes the "Current Targets" card.
 *
 * "No goal" is a first-class state — a user who skipped a target in onboarding
 * lands here to set one whenever they like.
 */

import { useId, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useProfile } from "@/lib/hooks/use-profile";
import { cn } from "@/lib/utils/cn";
import { deviceTimeZone } from "@/lib/utils/local-date";
import { apiFetch } from "@/lib/api/api-fetch";

export function GoalCard() {
  const { data: profile } = useProfile();
  const queryClient = useQueryClient();

  const goal = profile?.activeGoal ?? null;
  // A new goal starts from the newest weigh-in, not the weight the targets
  // were last calculated from — otherwise someone who has lost 79 → 76.2 kg
  // and sets a new target starts it at a stale 79 kg.
  const currentWeight =
    profile?.latestWeighIn?.weightKg ?? profile?.weightKg ?? null;

  const [editing, setEditing] = useState(false);
  const [target, setTarget] = useState("");
  const [months, setMonths] = useState("4");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  // Set when safety changed the plan: the deadline asked for an unsafe pace,
  // so the calories follow the fastest safe pace and this says why.
  const [safetyNote, setSafetyNote] = useState("");
  const targetId = useId();
  const monthsId = useId();

  function startEdit() {
    setTarget(goal?.targetValue?.toString() ?? "");
    setMonths("4");
    setError("");
    setEditing(true);
  }

  async function save() {
    const targetNum = parseFloat(target);
    if (!targetNum || targetNum < 30 || targetNum > 300) {
      setError("Enter a target weight between 30 and 300 kg.");
      return;
    }
    setBusy(true);
    setError("");
    setSafetyNote("");
    try {
      // The server works out whether this is a loss, gain or hold goal.
      const res = await apiFetch("/api/goals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          startValue: currentWeight ?? targetNum,
          targetValue: targetNum,
          timelineMonths: parseInt(months) || 4,
          // Dates the goal and the target-history row on this user's
          // calendar if their timezone has not been saved yet.
          timezone: deviceTimeZone(),
        }),
      });
      if (!res.ok) throw new Error();
      const saved: { targetSafety?: { adjusted: boolean; message?: string } } =
        await res.json();
      if (saved.targetSafety?.adjusted) {
        setSafetyNote(saved.targetSafety.message ?? "");
      }
      await queryClient.invalidateQueries({ queryKey: ["profile"] });
      setEditing(false);
    } catch {
      setError("Could not save the goal. Try again.");
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    setBusy(true);
    try {
      const res = await apiFetch("/api/goals", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ timezone: deviceTimeZone() }),
      });
      if (!res.ok) throw new Error();
      setSafetyNote("");
      await queryClient.invalidateQueries({ queryKey: ["profile"] });
      setEditing(false);
    } catch {
      setError("Could not remove the goal. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="bg-surface rounded-2xl p-5 lg:p-6 border border-border space-y-3">
      <h2 className="text-sm font-semibold text-text-secondary uppercase tracking-wider">
        Weight Goal
      </h2>

      {!editing && safetyNote && (
        <p
          role="status"
          className="text-sm rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-text-primary"
        >
          <span className="font-semibold">We set a safer pace. </span>
          {safetyNote} Your calorie target follows that safe pace.
        </p>
      )}

      {!editing && goal && (
        <div className="space-y-1">
          <div className="flex items-baseline justify-between">
            <span className="text-xs text-text-muted">Target weight</span>
            <span className="text-lg font-bold text-text-primary">
              {goal.targetValue} kg
            </span>
          </div>
          <div className="flex items-baseline justify-between">
            <span className="text-xs text-text-muted">Started at</span>
            <span className="text-sm text-text-secondary">
              {goal.startValue} kg
            </span>
          </div>
          <div className="flex items-baseline justify-between">
            <span className="text-xs text-text-muted">Target date</span>
            <span className="text-sm text-text-secondary">
              {new Date(goal.targetDate).toLocaleDateString()}
            </span>
          </div>
          <button
            type="button"
            onClick={startEdit}
            className="w-full mt-2 py-2 px-4 rounded-xl text-sm font-medium border border-border text-text-secondary hover:border-primary hover:text-primary transition-colors"
          >
            Change goal
          </button>
        </div>
      )}

      {!editing && !goal && (
        <div className="space-y-2">
          <p className="text-sm text-text-muted">
            No weight goal set. Add a target to track progress on your dashboard.
          </p>
          <button
            type="button"
            onClick={startEdit}
            className="w-full py-2 px-4 rounded-xl text-sm font-semibold bg-primary/10 text-primary hover:bg-primary/20 transition-colors"
          >
            Set a goal
          </button>
        </div>
      )}

      {editing && (
        <div className="space-y-3">
          <div>
            <label htmlFor={targetId} className="block text-xs text-text-muted mb-1">
              Target weight (kg){" "}
              {currentWeight != null && `· now ${currentWeight} kg`}
            </label>
            <input
              id={targetId}
              type="number"
              inputMode="decimal"
              value={target}
              onChange={(e) => setTarget(e.target.value)}
              placeholder="e.g. 72"
              className="w-full p-3 bg-background border border-border rounded-xl text-text-primary focus:border-primary focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor={monthsId} className="block text-xs text-text-muted mb-1">
              Timeline (months)
            </label>
            <input
              id={monthsId}
              type="number"
              inputMode="numeric"
              value={months}
              onChange={(e) => setMonths(e.target.value)}
              min={1}
              max={24}
              className="w-full p-3 bg-background border border-border rounded-xl text-text-primary focus:border-primary focus:outline-none"
            />
          </div>
          {error && <p className="text-sm text-red-400">{error}</p>}
          <div className="flex gap-2">
            <button
              type="button"
              onClick={save}
              disabled={busy}
              className={cn(
                "flex-1 py-2.5 px-4 rounded-xl text-sm font-semibold bg-primary text-background hover:bg-primary-hover transition-colors",
                busy && "opacity-50 cursor-not-allowed"
              )}
            >
              {busy ? "Saving..." : "Save goal"}
            </button>
            <button
              type="button"
              onClick={() => setEditing(false)}
              disabled={busy}
              className="py-2.5 px-4 rounded-xl text-sm font-medium border border-border text-text-secondary hover:bg-surface-hover transition-colors"
            >
              Cancel
            </button>
          </div>
          {goal && (
            <button
              type="button"
              onClick={remove}
              disabled={busy}
              className="w-full py-2 px-4 rounded-xl text-xs font-medium text-red-400 hover:bg-red-500/10 transition-colors"
            >
              Remove goal
            </button>
          )}
        </div>
      )}
    </div>
  );
}
