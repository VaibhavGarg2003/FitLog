import { describe, expect, it } from "vitest";
import { PASSWORD_MIN_LENGTH, passwordProblem } from "./password-policy";

describe("password policy", () => {
  it("accepts a long passphrase with no special characters", () => {
    expect(passwordProblem("correct horse battery")).toBeNull();
  });

  it("refuses anything shorter than the minimum", () => {
    expect(passwordProblem("a".repeat(PASSWORD_MIN_LENGTH - 1))).toMatch(/at least 12/);
    expect(passwordProblem("a".repeat(PASSWORD_MIN_LENGTH))).toBeNull();
  });

  it("refuses more than 72 bytes (bcrypt would silently ignore the rest)", () => {
    expect(passwordProblem("a".repeat(72))).toBeNull();
    expect(passwordProblem("a".repeat(73))).toMatch(/too long/);
    // 25 three-byte characters = 75 bytes even though it is only 25 characters.
    expect(passwordProblem("अ".repeat(25))).toMatch(/too long/);
  });
});
