/**
 * AI Fallback Chain — Cascading Provider Strategy
 * ════════════════════════════════════════════════
 *
 * THE PROBLEM:
 * ────────────
 * Free-tier LLM APIs have rate limits and occasional downtime.
 * If Gemini is rate-limited or slow, we try Groq. If Groq fails, OpenRouter.
 * If all fail, we return a graceful error — never crash the app.
 *
 * THE CHAIN:
 * ──────────
 * 1. Gemini 3.1 Flash Lite (primary — best quality, multimodal)
 * 2. Groq gpt-oss-120b (fast fallback — text only)
 * 3. OpenRouter Gemma 4 26B, free tier (second fallback — text only)
 * Exact model ids live in GROQ_MODEL / OPENROUTER_MODEL (groq.ts, openrouter.ts).
 *
 * ORDER: the default above, or AI_PROVIDERS (see providerOrder below).
 *
 * SKIPPING RULES:
 * ───────────────
 * - Provider is skipped if its API key is empty/missing
 * - Provider is skipped if request requires images and provider is text-only
 * - Timeouts are a BUDGET, not per-provider choices: the worst-case chain
 *   (all three time out in sequence) must fit well inside the function's max
 *   duration, so parsing keeps it to ~8s → Gemini 4s + Groq 2s + OpenRouter 2s.
 *   Those are the defaults (meal parsing). A caller with a longer route
 *   budget — the AI reports, whose answers are longer — passes `timeoutsMs`.
 */

import { callGemini } from "./gemini";
import { callGroq } from "./groq";
import { callOpenRouter } from "./openrouter";

export type AIProvider = "gemini" | "groq" | "openrouter";

export interface FallbackRequest {
  systemPrompt: string;
  userMessage: string;
  /** If true, only Gemini is tried (our Groq/OpenRouter clients are text-only) */
  requiresMultimodal?: boolean;
  /** Base64-encoded image data (for Gemini multimodal) */
  imageBase64?: string;
  imageMimeType?: string;
  /**
   * Per-provider timeouts for a caller whose route allows longer than the
   * default ~8s chain. They still SUM: keep the total under the route's
   * maxDuration (and, for reports, under the generation lease).
   */
  timeoutsMs?: Partial<Record<AIProvider, number>>;
}

export interface FallbackSuccess {
  ok: true;
  text: string;
  provider: AIProvider;
}

export interface FallbackFailure {
  ok: false;
  error: string;
  /** Which providers were attempted and why they failed */
  attempts: Array<{ provider: AIProvider; error: string }>;
}

export type FallbackResult = FallbackSuccess | FallbackFailure;

const ALL_PROVIDERS: readonly AIProvider[] = ["gemini", "groq", "openrouter"];

const API_KEY_ENV: Record<AIProvider, string> = {
  gemini: "GEMINI_API_KEY",
  groq: "GROQ_API_KEY",
  openrouter: "OPENROUTER_API_KEY",
};

const LABEL: Record<AIProvider, string> = {
  gemini: "Gemini",
  groq: "Groq",
  openrouter: "OpenRouter",
};

/**
 * Which providers to try, in order. AI_PROVIDERS (comma-separated) lets the
 * owner reorder or drop one without a code change — e.g. leave out Gemini
 * while its project is on Google's unpaid tier, whose terms allow prompts to
 * be used for training and human review. Unknown names are ignored; an
 * empty or missing value means the default order.
 */
export function providerOrder(
  env: Record<string, string | undefined> = process.env
): AIProvider[] {
  const requested = (env.AI_PROVIDERS ?? "")
    .split(",")
    .map((name) => name.trim().toLowerCase())
    .filter((name): name is AIProvider => (ALL_PROVIDERS as readonly string[]).includes(name));
  const unique = [...new Set(requested)];
  return unique.length > 0 ? unique : [...ALL_PROVIDERS];
}

function callProvider(provider: AIProvider, request: FallbackRequest) {
  const timeoutMs = request.timeoutsMs?.[provider];
  switch (provider) {
    case "gemini":
      return callGemini({
        systemPrompt: request.systemPrompt,
        userMessage: request.userMessage,
        imageBase64: request.imageBase64,
        imageMimeType: request.imageMimeType,
        timeoutMs,
      });
    case "groq":
      return callGroq({ systemPrompt: request.systemPrompt, userMessage: request.userMessage, timeoutMs });
    case "openrouter":
      return callOpenRouter({ systemPrompt: request.systemPrompt, userMessage: request.userMessage, timeoutMs });
  }
}

/**
 * Run the AI fallback chain: try each configured provider in order, skipping
 * any without an API key, and return the first success.
 *
 * Images can only go to Gemini (the other clients are text-only), so an
 * image request tries Gemini alone.
 */
export async function runWithFallback(
  request: FallbackRequest
): Promise<FallbackResult> {
  const attempts: Array<{ provider: AIProvider; error: string }> = [];
  const order = providerOrder();
  const providers = request.requiresMultimodal
    ? order.filter((provider) => provider === "gemini")
    : order;

  for (const provider of providers) {
    if (!process.env[API_KEY_ENV[provider]]) {
      attempts.push({ provider, error: "API key not configured" });
      continue;
    }
    try {
      const result = await callProvider(provider, request);
      return { ok: true, text: result.text, provider: result.provider };
    } catch (error: unknown) {
      // Provider messages are status + error code only (provider-error.ts),
      // so this log line never contains what the user typed.
      const message = error instanceof Error ? error.message : "Unknown error";
      attempts.push({ provider, error: message });
      console.warn(`[AI Fallback] ${LABEL[provider]} failed: ${message}`);
    }
  }

  if (request.requiresMultimodal) {
    return {
      ok: false,
      error: "Image processing is only available with Gemini. Please describe your meal in text instead.",
      attempts,
    };
  }

  return {
    ok: false,
    error: "All AI providers failed. Please log your meal manually using the search.",
    attempts,
  };
}
