import { describe, expect, it } from "vitest";
import { providerOrder } from "./fallback";

describe("providerOrder (AI_PROVIDERS)", () => {
  it("defaults to Gemini → Groq → OpenRouter", () => {
    expect(providerOrder({})).toEqual(["gemini", "groq", "openrouter"]);
    expect(providerOrder({ AI_PROVIDERS: "  " })).toEqual(["gemini", "groq", "openrouter"]);
  });

  it("reorders and drops providers, e.g. leaving out unpaid Gemini", () => {
    expect(providerOrder({ AI_PROVIDERS: "groq, openrouter" })).toEqual(["groq", "openrouter"]);
    expect(providerOrder({ AI_PROVIDERS: "OpenRouter,GEMINI" })).toEqual(["openrouter", "gemini"]);
  });

  it("ignores unknown names and duplicates", () => {
    expect(providerOrder({ AI_PROVIDERS: "groq,chatgpt,groq" })).toEqual(["groq"]);
    expect(providerOrder({ AI_PROVIDERS: "nope" })).toEqual(["gemini", "groq", "openrouter"]);
  });
});
