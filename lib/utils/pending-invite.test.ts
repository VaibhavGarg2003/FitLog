import { describe, expect, it } from "vitest";
import { isInvitePath, isReturnPath, pendingInvitePath } from "./pending-invite";

const CODE = "AbCdEfGhIjKlMnOpQrSt_-";

describe("pending invite path", () => {
  it("accepts only an exact invite path", () => {
    expect(isInvitePath(`/buddies/invite/${CODE}`)).toBe(true);
    expect(pendingInvitePath(`/buddies/invite/${CODE}`)).toBe(`/buddies/invite/${CODE}`);
  });

  it("never becomes an open redirect", () => {
    for (const bad of [
      undefined,
      "",
      "https://evil.example/buddies/invite/" + CODE,
      "//evil.example",
      "/dashboard",
      `/buddies/invite/${CODE}/../../x`,
      `/buddies/invite/${CODE}?x=1`,
      "/buddies/invite/short",
    ]) {
      expect(pendingInvitePath(bad)).toBeNull();
    }
  });

  it("also remembers a shared-plan path (launch audit: signup lost it)", () => {
    expect(isReturnPath("/s/AbCdEfGh123")).toBe(true);
    expect(pendingInvitePath("/s/AbCdEfGh123")).toBe("/s/AbCdEfGh123");
    expect(isInvitePath("/s/AbCdEfGh123")).toBe(false);
    for (const bad of ["/s/", "/s/a", "/s/AbCdEfGh123/x", "/s/AbCd?x=1", "/s/../dashboard"]) {
      expect(pendingInvitePath(bad)).toBeNull();
    }
  });
});
