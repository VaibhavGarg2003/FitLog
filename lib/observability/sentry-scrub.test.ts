import { describe, expect, it } from "vitest";
import type { ErrorEvent } from "@sentry/nextjs";
import { scrubBreadcrumb, scrubEvent, stripQuery } from "./sentry-scrub";

describe("Sentry scrubbing", () => {
  it("drops query strings and fragments", () => {
    expect(stripQuery("https://x.dev/api/foods/search?q=paneer")).toBe("https://x.dev/api/foods/search");
    expect(stripQuery("/chat/abc#top")).toBe("/chat/abc");
    expect(stripQuery("/dashboard")).toBe("/dashboard");
  });

  it("removes bodies, headers, cookies and the user from an event", () => {
    const event = {
      type: undefined,
      user: { id: "u1", email: "a@b.c" },
      request: {
        url: "https://x.dev/api/nutrition/meals?date=2026-12-13",
        data: '{"food":"2 rotis"}',
        headers: { cookie: "sb-token" },
        cookies: { sb: "token" },
        query_string: "date=2026-12-13",
      },
      breadcrumbs: [
        { category: "console", message: "upstream said: 2 rotis" },
        { category: "fetch", data: { url: "/api/foods/search?q=dal" } },
      ],
    } as unknown as ErrorEvent;

    const scrubbed = scrubEvent(event);
    expect(scrubbed.user).toBeUndefined();
    expect(scrubbed.request).toEqual({ url: "https://x.dev/api/nutrition/meals" });
    expect(scrubbed.breadcrumbs).toEqual([{ category: "fetch", data: { url: "/api/foods/search" } }]);
  });

  it("drops console breadcrumbs and strips navigation URLs", () => {
    expect(scrubBreadcrumb({ category: "console", message: "x" })).toBeNull();
    expect(scrubBreadcrumb({ category: "navigation", data: { from: "/a?x=1", to: "/b?y=2" } })).toEqual({
      category: "navigation",
      data: { from: "/a", to: "/b" },
    });
  });
});
