/**
 * Legal config — the contact address fails closed, and the constants the
 * documents print are sane.
 */

import { describe, it, expect } from "vitest";
import {
  LEGAL_VERSION,
  MIN_AGE,
  RETENTION_RULES,
  SERVICE_PROVIDERS,
  CHAT_MESSAGE_RETENTION_DAYS,
  legalContactEmail,
} from "./config";

describe("legalContactEmail", () => {
  it("returns a configured address, trimmed", () => {
    expect(legalContactEmail({ LEGAL_CONTACT_EMAIL: "  privacy@example.com \n" })).toBe(
      "privacy@example.com"
    );
  });

  it("returns null outside production when missing or malformed", () => {
    expect(legalContactEmail({})).toBeNull();
    expect(legalContactEmail({ LEGAL_CONTACT_EMAIL: "" })).toBeNull();
    expect(legalContactEmail({ LEGAL_CONTACT_EMAIL: "not-an-email" })).toBeNull();
    expect(legalContactEmail({ LEGAL_CONTACT_EMAIL: "a@b", VERCEL_ENV: "preview" })).toBeNull();
  });

  // The point of the guard: a production deploy can never publish a Privacy
  // Policy with no way to reach the operator.
  it("throws on a Vercel production build when missing or malformed", () => {
    expect(() => legalContactEmail({ VERCEL_ENV: "production" })).toThrow(/LEGAL_CONTACT_EMAIL/);
    expect(() =>
      legalContactEmail({ VERCEL_ENV: "production", LEGAL_CONTACT_EMAIL: "Name <a@b.com>" })
    ).toThrow(/LEGAL_CONTACT_EMAIL/);
  });

  it("accepts a valid address in production", () => {
    expect(
      legalContactEmail({ VERCEL_ENV: "production", LEGAL_CONTACT_EMAIL: "privacy@example.com" })
    ).toBe("privacy@example.com");
  });
});

describe("legal constants", () => {
  it("version is a calendar day, so versions sort and compare as text", () => {
    expect(LEGAL_VERSION).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it("the app is adults-only", () => {
    expect(MIN_AGE).toBe(18);
  });

  it("the retention table prints the chat period the clean-up job uses", () => {
    const chat = RETENTION_RULES.find((rule) => rule.data === "Chat messages");
    expect(chat?.kept).toContain(`${CHAT_MESSAGE_RETENTION_DAYS} days`);
  });

  it("every provider row is filled in", () => {
    expect(SERVICE_PROVIDERS.length).toBeGreaterThan(0);
    for (const provider of SERVICE_PROVIDERS) {
      expect(provider.name).not.toBe("");
      expect(provider.purpose).not.toBe("");
      expect(provider.data).not.toBe("");
      expect(provider.location).not.toBe("");
    }
  });
});

describe("effective date", () => {
  it("is the version date written out, so the two never disagree", async () => {
    const { LEGAL_EFFECTIVE_DATE, LEGAL_VERSION } = await import("./config");
    const [year, month, day] = LEGAL_VERSION.split("-").map(Number);
    const months = ["January", "February", "March", "April", "May", "June", "July",
      "August", "September", "October", "November", "December"];
    expect(LEGAL_EFFECTIVE_DATE).toBe(`${day} ${months[month - 1]} ${year}`);
  });
});
