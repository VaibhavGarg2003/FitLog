/**
 * Groq AI Provider — Fast Fallback #1
 * ════════════════════════════════════
 *
 * Uses Groq's OpenAI-compatible API.
 * Groq serves this model on its LPU infrastructure; latency varies by request.
 *
 * MODEL: openai/gpt-oss-120b
 * ─────
 * OpenAI's open-weight 120B model, served by Groq. Free-tier rate limits are
 * per model and change over time — check the Groq console, not this comment.
 *
 * WHY OPENAI-COMPATIBLE?
 * ──────────────────────
 * Groq, OpenRouter, and many others use the same API format as OpenAI.
 * This means the request body structure is identical:
 *   { model, messages: [{ role, content }], ... }
 * This makes it trivial to swap between providers.
 *
 * TEXT ONLY — cannot process images.
 * If the user uploads a photo, this provider is skipped.
 */

import { providerErrorMessage } from "./provider-error";

// Overridable without a code change: free models get retired or rate-limited
// upstream, and swapping one should be an env edit, not a deploy of new code.
const GROQ_MODEL = process.env.GROQ_MODEL?.trim() || "openai/gpt-oss-120b";
const GROQ_BASE_URL = "https://api.groq.com/openai/v1/chat/completions";
// Part of the 8s parsing-chain budget (Gemini 4s + Groq 2s + OpenRouter 2s) —
// see gemini.ts for the derivation.
const GROQ_TIMEOUT_MS = 2000;

interface GroqRequest {
  /** Override the default timeout (a caller with a bigger budget, e.g. reports). */
  timeoutMs?: number;
  systemPrompt: string;
  userMessage: string;
}

interface GroqResponse {
  text: string;
  provider: "groq";
}

/**
 * Call Groq (gpt-oss-120b) and return the raw text response.
 *
 * @throws Error if the API key is missing, call fails, or times out
 */
export async function callGroq(request: GroqRequest): Promise<GroqResponse> {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) {
    throw new Error("GROQ_API_KEY is not configured");
  }

  const body = {
    model: GROQ_MODEL,
    messages: [
      { role: "system", content: request.systemPrompt },
      { role: "user", content: request.userMessage },
    ],
    temperature: 0.2,
    max_tokens: 2048,
    response_format: { type: "json_object" },
    // response_format: json_object tells the model to return valid JSON
    // Same concept as Gemini's responseMimeType: "application/json"
  };

  const timeoutMs = request.timeoutMs ?? GROQ_TIMEOUT_MS;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(GROQ_BASE_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify(body),
      signal: controller.signal,
    });

    if (!response.ok) {
      // Status + error code only: the body can echo what the user typed.
      throw new Error(providerErrorMessage("Groq", response.status, await response.text()));
    }

    const data = await response.json();

    // OpenAI-compatible response structure:
    // { choices: [{ message: { content: "..." } }] }
    const text = data?.choices?.[0]?.message?.content;

    if (!text) {
      throw new Error("Groq returned empty response");
    }

    return { text, provider: "groq" };
  } catch (error: unknown) {
    if (error instanceof Error && error.name === "AbortError") {
      throw new Error(`Groq timed out after ${timeoutMs}ms`);
    }
    throw error;
  } finally {
    clearTimeout(timeout);
  }
}
