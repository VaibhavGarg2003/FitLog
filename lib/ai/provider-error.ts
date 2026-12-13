/**
 * Safe error messages for AI provider failures
 * ════════════════════════════════════════════
 *
 * Provider error bodies can echo the request — i.e. the meal or workout the
 * user typed — and these messages end up in server logs and error reports.
 * So a failure is described by the HTTP status plus, at most, the provider's
 * short machine-readable error code. Never the body itself.
 */

/** A provider error code is a short identifier; anything else is dropped. */
const SAFE_CODE = /^[A-Za-z0-9_.\- ]{1,60}$/;

function errorCodeFrom(body: string): string | null {
  try {
    const parsed = JSON.parse(body) as {
      error?: { code?: unknown; status?: unknown; type?: unknown } | unknown;
    };
    const error = parsed?.error;
    if (error && typeof error === "object") {
      const { code, status, type } = error as { code?: unknown; status?: unknown; type?: unknown };
      for (const candidate of [status, code, type]) {
        const text = typeof candidate === "number" ? String(candidate) : candidate;
        if (typeof text === "string" && SAFE_CODE.test(text)) return text;
      }
    }
  } catch {
    // Not JSON: no code to report.
  }
  return null;
}

/** "Groq API error (429: rate_limit_exceeded)" — never the response body. */
export function providerErrorMessage(provider: string, status: number, body: string): string {
  const code = errorCodeFrom(body);
  return `${provider} API error (${status}${code ? `: ${code}` : ""})`;
}
