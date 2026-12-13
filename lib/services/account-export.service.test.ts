/**
 * Account export — the serialiser and the byte stream
 *
 * The export is assembled as text, piece by piece, so the things that can go
 * wrong are exactly the things a JSON library normally does for you: commas
 * between pages, empty lists, BigInt, undefined. Each has a test.
 */

import { describe, it, expect, vi } from "vitest";

// The service imports the repository (and so Prisma) at module load; these
// tests never touch the database.
vi.mock("@/lib/repositories/export.repository", () => ({}));
vi.mock("@sentry/nextjs", () => ({ captureException: vi.fn(() => "test-correlation-id") }));

import {
  exportToStream,
  serializeExport,
  type ExportSection,
} from "./account-export.service";

async function collect(chunks: AsyncIterable<string>): Promise<string> {
  let text = "";
  for await (const chunk of chunks) text += chunk;
  return text;
}

async function* pagesOf(...pages: unknown[][]): AsyncGenerator<unknown[]> {
  for (const page of pages) yield page;
}

describe("serializeExport", () => {
  it("produces one valid JSON object with every section", async () => {
    const sections: ExportSection[] = [
      { key: "account", value: async () => ({ email: "a@example.com" }) },
      { key: "workouts", pages: () => pagesOf([{ n: 1 }, { n: 2 }], [{ n: 3 }]) },
      { key: "goals", value: async () => [] },
    ];

    const parsed = JSON.parse(await collect(serializeExport({ formatVersion: 1 }, sections)));

    expect(parsed).toEqual({
      meta: { formatVersion: 1 },
      account: { email: "a@example.com" },
      workouts: [{ n: 1 }, { n: 2 }, { n: 3 }],
      goals: [],
    });
  });

  it("writes an empty list for a paged section with no rows", async () => {
    const parsed = JSON.parse(
      await collect(serializeExport({}, [{ key: "meals", pages: () => pagesOf() }]))
    );
    expect(parsed.meals).toEqual([]);
  });

  // An empty page in the middle must not leave ",," or a leading comma.
  it("skips empty pages without breaking the commas", async () => {
    const parsed = JSON.parse(
      await collect(
        serializeExport({}, [
          { key: "meals", pages: () => pagesOf([], [{ n: 1 }], [], [{ n: 2 }]) },
        ])
      )
    );
    expect(parsed.meals).toEqual([{ n: 1 }, { n: 2 }]);
  });

  it("writes BigInt as a string and a missing value as null", async () => {
    const parsed = JSON.parse(
      await collect(
        serializeExport({}, [
          { key: "messages", pages: () => pagesOf([{ id: BigInt("9007199254740993") }]) },
          { key: "profile", value: async () => undefined },
        ])
      )
    );
    // Beyond Number.MAX_SAFE_INTEGER: must survive exactly.
    expect(parsed.messages[0].id).toBe("9007199254740993");
    expect(parsed.profile).toBeNull();
  });

  it("escapes keys and text that contain quotes", async () => {
    const parsed = JSON.parse(
      await collect(serializeExport({}, [{ key: 'a"b', value: async () => 'say "hi"\n' }]))
    );
    expect(parsed['a"b']).toBe('say "hi"\n');
  });

  it("reads sections one at a time, in order", async () => {
    const order: string[] = [];
    const sections: ExportSection[] = [
      {
        key: "first",
        value: async () => {
          order.push("first");
          return 1;
        },
      },
      {
        key: "second",
        value: async () => {
          order.push("second");
          return 2;
        },
      },
    ];

    const chunks = serializeExport({}, sections);
    await chunks.next(); // the meta chunk
    expect(order).toEqual([]); // nothing read before it is needed

    await collect(chunks);
    expect(order).toEqual(["first", "second"]);
  });
});

describe("exportToStream", () => {
  async function readAll(stream: ReadableStream<Uint8Array>): Promise<string> {
    return new Response(stream).text();
  }

  it("delivers the chunks as UTF-8 bytes", async () => {
    async function* chunks() {
      yield '{"name":';
      yield '"रोटी"}'; // "roti" in Devanagari: multi-byte
    }
    expect(JSON.parse(await readAll(exportToStream(chunks(), "test")))).toEqual({
      name: "रोटी",
    });
  });

  // A failure half-way must abort the download, not deliver a file that
  // merely looks complete.
  it("errors the stream when a section fails", async () => {
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
    async function* chunks(): AsyncGenerator<string> {
      yield '{"meta":{}';
      throw new Error("database went away");
    }

    await expect(readAll(exportToStream(chunks(), "test"))).rejects.toThrow(
      "database went away"
    );
    consoleError.mockRestore();
  });

  it("stops reading when the download is cancelled", async () => {
    let finished = false;
    async function* chunks(): AsyncGenerator<string> {
      try {
        yield "a";
        yield "b";
      } finally {
        finished = true;
      }
    }

    const reader = exportToStream(chunks(), "test").getReader();
    await reader.read();
    await reader.cancel();
    expect(finished).toBe(true);
  });
});
