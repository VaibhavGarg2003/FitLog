import { describe, expect, it } from "vitest";
import { assertWithinBudget, assertWithinTotal, budgetWindowStart } from "./write-budget";
import { TooManyRequestsError } from "@/lib/utils/errors";

describe("write budgets", () => {
  it("allows writes up to the limit and refuses past it", () => {
    expect(() => assertWithinBudget(199, 1, 200, "foods")).not.toThrow();
    expect(() => assertWithinBudget(200, 1, 200, "foods")).toThrow(TooManyRequestsError);
    // A batch counts every row it adds.
    expect(() => assertWithinBudget(195, 10, 200, "foods")).toThrow(/200/);
  });

  it("refuses a new item once an account keeps the maximum", () => {
    expect(() => assertWithinTotal(99, 100, "templates")).not.toThrow();
    expect(() => assertWithinTotal(100, 100, "templates")).toThrow(/Delete some/);
  });

  it("counts the last 24 hours", () => {
    const now = new Date("2026-12-13T12:00:00Z");
    expect(budgetWindowStart(now).toISOString()).toBe("2026-12-12T12:00:00.000Z");
  });
});
