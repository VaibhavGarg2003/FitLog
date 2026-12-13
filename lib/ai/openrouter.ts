/**
 * OpenRouter AI Provider — Fallback #2
 * ═════════════════════════════════════
 *
 * Uses OpenRouter's OpenAI-compatible API.
 * OpenRouter aggregates many models — we use Google Gemma 4 (free).
 *
 * MODEL: google/gemma-4-26b-a4b-it:free
 * ─────
 * Google Gemma 4 26B — strong multilingual model, free on OpenRouter
 *
 * TEXT-ONLY CLIENT — this integration never sends image inputs (the model
 * itself may support them; this client doesn't use that).
 */

import { providerErrorMessage } from "./provider-error";

// Overridable without a code change: free models get retired or rate-limited
// upstream, and swapping one should be an env edit, not a deploy of new code.
const OPENROUTER_MODEL = process.env.OPENROUTER_MODEL?.trim() || "google/gemma-4-26b-a4b-it:free";
const OPENROUTER_BASE_URL = "https://openrouter.ai/api/v1/chat/completions";
// Part of the 8s parsing-chain budget (Gemini 4s + Groq 2s + OpenRouter 2s) —
// see gemini.ts for the derivation.
const OPENROUTER_TIMEOUT_MS = 2000;

/**
 * The URL OpenRouter attributes our requests to (HTTP-Referer).
 *
 * This used to be hardcoded to https://fitlog.vercel.app — a domain that
 * belongs to someone else's project, not ours. Reading it from Vercel instead
 * means it is always our own domain and follows a domain switch with no code
 * change:
 *   1. VERCEL_PROJECT_PRODUCTION_URL — the project's production domain; set on
 *      every Vercel deployment, previews included (host only, no protocol).
 *   2. VERCEL_URL — this deployment's own *.vercel.app host, if the project has
 *      "Enable access to System Environment Variables" turned off.
 *   3. localhost — local development (neither variable exists).
 */
export function openRouterReferer(
  env: Record<string, string | undefined> = process.env
): string {
  const host =
    env.VERCEL_PROJECT_PRODUCTION_URL?.trim() || env.VERCEL_URL?.trim();
  return host ? `https://${host}` : "http://localhost:3000";
}

interface OpenRouterRequest {
  /** Override the default timeout (a caller with a bigger budget, e.g. reports). */
  timeoutMs?: number;
  systemPrompt: string;
  userMessage: string;
}

interface OpenRouterResponse {
  text: string;
  provider: "openrouter";
}

/**
 * Call OpenRouter (Gemma 4 26B) and return the raw text response.
 *
 * @throws Error if the API key is missing, call fails, or times out
 */
export async function callOpenRouter(
  request: OpenRouterRequest
): Promise<OpenRouterResponse> {
  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) {
    throw new Error("OPENROUTER_API_KEY is not configured");
  }

  const body = {
    model: OPENROUTER_MODEL,
    messages: [
      { role: "system", content: request.systemPrompt },
      { role: "user", content: request.userMessage },
    ],
    temperature: 0.2,
    max_tokens: 2048,
    // Route only to providers that neither store nor train on prompts (the
    // text is someone's meals or workouts). If no free endpoint qualifies,
    // OpenRouter refuses and the chain falls through to manual logging —
    // privacy first. OPENROUTER_DATA_COLLECTION=allow relaxes it.
    provider: {
      data_collection: process.env.OPENROUTER_DATA_COLLECTION === "allow" ? "allow" : "deny",
    },
    // OpenRouter does not always support response_format for all models,
    // so we instruct JSON output in the system prompt instead.
  };

  const timeoutMs = request.timeoutMs ?? OPENROUTER_TIMEOUT_MS;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(OPENROUTER_BASE_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
        // OpenRouter requires an HTTP-Referer header for free models
        "HTTP-Referer": openRouterReferer(),
        "X-Title": "FitLog",
      },
      body: JSON.stringify(body),
      signal: controller.signal,
    });

    if (!response.ok) {
      // Status + error code only: the body can echo what the user typed.
      throw new Error(providerErrorMessage("OpenRouter", response.status, await response.text()));
    }

    const data = await response.json();

    // Same OpenAI-compatible response structure as Groq
    const text = data?.choices?.[0]?.message?.content;

    if (!text) {
      throw new Error("OpenRouter returned empty response");
    }

    return { text, provider: "openrouter" };
  } catch (error: unknown) {
    if (error instanceof Error && error.name === "AbortError") {
      throw new Error(`OpenRouter timed out after ${timeoutMs}ms`);
    }
    throw error;
  } finally {
    clearTimeout(timeout);
  }
}
