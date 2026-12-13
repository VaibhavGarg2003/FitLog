import { describe, it, expect } from "vitest";
import { goalForWeightTarget } from "./goal-for-target";

describe("goalForWeightTarget (launch audit N2)", () => {
  it("a lower target means losing fat — even for a 'maintain' profile", () => {
    // The bug: this profile kept maintenance calories after saving a loss goal.
    expect(goalForWeightTarget("MAINTAIN", 70, 60)).toBe("LOSE_FAT");
  });

  it("a higher target means gaining — even for a 'lose fat' profile", () => {
    expect(goalForWeightTarget("LOSE_FAT", 70, 75)).toBe("GAIN_MUSCLE");
  });

  it("a target within 0.5 kg means holding weight", () => {
    expect(goalForWeightTarget("LOSE_FAT", 70, 70.4)).toBe("MAINTAIN");
  });

  it("keeps RECOMP for a loss or hold target, but not for a gain", () => {
    expect(goalForWeightTarget("RECOMP", 80, 76)).toBe("RECOMP");
    expect(goalForWeightTarget("RECOMP", 80, 80)).toBe("RECOMP");
    expect(goalForWeightTarget("RECOMP", 80, 84)).toBe("GAIN_MUSCLE");
  });

  it("works for a profile with no goal saved yet", () => {
    expect(goalForWeightTarget(null, 70, 65)).toBe("LOSE_FAT");
  });
});
