/**
 * Account Export Service — "Download my data"
 * ═══════════════════════════════════════════
 *
 * Turns everything one user has stored into a single JSON file. This is the
 * "right of access / data portability" a privacy policy promises, made real.
 *
 * WHY IT STREAMS
 * ──────────────
 * Vercel caps a buffered function response at 4.5 MB. A few years of sets and
 * meals passes that, and the failure would be silent for exactly the users
 * with the most data. A streamed response has no such cap, so the file is
 * written piece by piece: each section is read, serialised and sent before
 * the next one is read. Memory stays flat too.
 *
 * WHY THE SERIALISER IS SEPARATE FROM THE DATA
 * ────────────────────────────────────────────
 * serializeExport() knows nothing about the database: it takes a list of
 * sections and yields JSON text. That makes the part that must be exactly
 * right (commas, brackets, BigInt, empty pages) testable with plain arrays.
 * buildAccountExport() is the only place that knows which tables exist.
 *
 * IF A SECTION FAILS HALF-WAY
 * ───────────────────────────
 * The stream is errored, which aborts the download in the browser. A
 * truncated file that looks complete would be worse than a failed one.
 */

import * as Sentry from "@sentry/nextjs";
import {
  exportAccount,
  exportCoachReports,
  exportCustomFoods,
  exportGoals,
  exportLegacyWeeklyReports,
  exportMealPages,
  exportProfile,
  exportSentMessagePages,
  exportSocial,
  exportStepLogs,
  exportTargetHistory,
  exportWeightLogs,
  exportWorkoutPages,
  exportWorkoutTemplates,
} from "@/lib/repositories/export.repository";
import { LEGAL_VERSION } from "@/lib/legal/config";

/** Bump when the file's shape changes in a way a reader must know about. */
export const EXPORT_FORMAT_VERSION = 1;

/** One top-level key of the file: a single value, or a list read in pages. */
export type ExportSection =
  | { key: string; value: () => Promise<unknown> }
  | { key: string; pages: () => AsyncIterable<unknown[]> };

/** JSON has no BigInt (message ids are BigInt): write them as strings. */
function replacer(_key: string, value: unknown): unknown {
  return typeof value === "bigint" ? value.toString() : value;
}

function toJson(value: unknown): string {
  // JSON.stringify(undefined) is undefined, which would write the text
  // "undefined" into the file. A missing value is null.
  return JSON.stringify(value === undefined ? null : value, replacer);
}

/**
 * Yield one JSON object, in pieces: {"meta":…,"<key>":…,"<key>":[…]}.
 * Concatenating everything yielded gives valid JSON.
 */
export async function* serializeExport(
  meta: Record<string, unknown>,
  sections: readonly ExportSection[]
): AsyncGenerator<string> {
  yield `{"meta":${toJson(meta)}`;

  for (const section of sections) {
    yield `,${JSON.stringify(section.key)}:`;

    if ("value" in section) {
      yield toJson(await section.value());
      continue;
    }

    yield "[";
    let first = true;
    for await (const page of section.pages()) {
      if (page.length === 0) continue;
      // One chunk per page, not per row: fewer, larger writes.
      yield (first ? "" : ",") + page.map(toJson).join(",");
      first = false;
    }
    yield "]";
  }

  yield "}";
}

/** What the Django sharing service said about this user's shared links. */
export type SharedLinksResult =
  | { available: true; links: unknown }
  | { available: false; note: string };

/**
 * The whole export for one user, as JSON text chunks.
 *
 * `sharedLinks` is a promise started by the route BEFORE the response begins:
 * the Django call needs the request's cookies, which are gone once streaming
 * starts. It must never reject (see loadSharedLinks in the route).
 */
export function buildAccountExport(
  userId: string,
  options: { sharedLinks: Promise<SharedLinksResult>; now?: Date }
): AsyncGenerator<string> {
  const meta = {
    app: "FitLog",
    formatVersion: EXPORT_FORMAT_VERSION,
    exportedAt: (options.now ?? new Date()).toISOString(),
    legalVersion: LEGAL_VERSION,
    notes: [
      "Dates written as YYYY-MM-DD are calendar days in your own time zone.",
      "Other timestamps are UTC.",
      "Chat: only messages you sent are included. Messages you received belong to the people who wrote them.",
      "Weights are in kilograms and heights in centimetres, whatever units the app displays.",
    ],
  };

  const sections: ExportSection[] = [
    { key: "account", value: () => exportAccount(userId) },
    { key: "profile", value: () => exportProfile(userId) },
    { key: "goals", value: () => exportGoals(userId) },
    { key: "targetHistory", value: () => exportTargetHistory(userId) },
    { key: "weightLogs", value: () => exportWeightLogs(userId) },
    { key: "stepLogs", value: () => exportStepLogs(userId) },
    { key: "workouts", pages: () => exportWorkoutPages(userId) },
    { key: "meals", pages: () => exportMealPages(userId) },
    { key: "customFoods", value: () => exportCustomFoods(userId) },
    { key: "workoutTemplates", value: () => exportWorkoutTemplates(userId) },
    { key: "coachReports", value: () => exportCoachReports(userId) },
    { key: "legacyWeeklyReports", value: () => exportLegacyWeeklyReports(userId) },
    { key: "buddiesAndChat", value: () => exportSocial(userId) },
    { key: "chatMessagesSent", pages: () => exportSentMessagePages(userId) },
    // Last: the sharing service may be waking from sleep, and by now it has
    // had the whole export to do so.
    { key: "sharedLinks", value: () => options.sharedLinks },
  ];

  return serializeExport(meta, sections);
}

/**
 * Wrap the text chunks in a byte stream for a Response.
 *
 * Pull-based: the next section is only read when the client has taken the
 * previous chunk, so a slow download does not pile the file up in memory.
 */
export function exportToStream(
  chunks: AsyncGenerator<string>,
  context: string
): ReadableStream<Uint8Array> {
  const encoder = new TextEncoder();

  return new ReadableStream<Uint8Array>({
    async pull(controller) {
      try {
        const next = await chunks.next();
        if (next.done) {
          controller.close();
          return;
        }
        controller.enqueue(encoder.encode(next.value));
      } catch (error) {
        // Headers are already sent, so there is no status code left to
        // change. Erroring the stream aborts the download instead of
        // delivering half a file.
        const correlationId = Sentry.captureException(error, { tags: { route: context } });
        console.error(`[${context}] Export failed mid-stream (${correlationId}):`, error);
        controller.error(error);
      }
    },
    async cancel() {
      // The user closed the tab: stop reading the database.
      await chunks.return(undefined);
    },
  });
}
