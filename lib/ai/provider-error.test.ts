import { describe, expect, it } from "vitest";
import { providerErrorMessage } from "./provider-error";

describe("providerErrorMessage", () => {
  it("keeps the status and a short error code", () => {
    const body = JSON.stringify({ error: { code: "rate_limit_exceeded", message: "slow down" } });
    expect(providerErrorMessage("Groq", 429, body)).toBe("Groq API error (429: rate_limit_exceeded)");
  });

  it("never includes the body, even when it echoes what the user typed", () => {
    const body = JSON.stringify({ error: { message: "Invalid input: '2 rotis and dal'" } });
    const message = providerErrorMessage("Gemini", 400, body);
    expect(message).toBe("Gemini API error (400)");
    expect(message).not.toContain("rotis");
  });

  it("drops a 'code' that is really free text", () => {
    const body = JSON.stringify({ error: { code: "user said: I ate 2 rotis, 1 bowl of dal and rice" } });
    expect(providerErrorMessage("OpenRouter", 400, body)).toBe("OpenRouter API error (400)");
  });

  it("copes with non-JSON bodies", () => {
    expect(providerErrorMessage("Groq", 502, "<html>Bad gateway</html>")).toBe("Groq API error (502)");
  });
});
