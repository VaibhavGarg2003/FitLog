/**
 * The fitness goal a weight target implies.
 *
 * Decided on the server, so the goal row and the calorie calculation can
 * never disagree (launch audit N2: a "maintain" profile could save a loss
 * goal and keep maintenance calories, because the engine plans from the
 * profile's goal while the browser guessed the goal row's type).
 *
 * Direction comes from the weights. RECOMP is kept for a loss or hold target
 * (recomp = lose fat while building muscle, and the engine already plans it
 * with a muscle-friendly macro split); a gain target always means gaining.
 * Differences under 0.5 kg count as "hold", the engine's own threshold.
 */

type FitnessGoal = "LOSE_FAT" | "GAIN_MUSCLE" | "MAINTAIN" | "RECOMP";

export function goalForWeightTarget(
  currentGoal: FitnessGoal | null,
  startKg: number,
  targetKg: number
): FitnessGoal {
  const change = targetKg - startKg;
  if (change >= 0.5) return "GAIN_MUSCLE";
  if (currentGoal === "RECOMP") return "RECOMP";
  return change <= -0.5 ? "LOSE_FAT" : "MAINTAIN";
}
