/**
 * Third-party notices — what open-source code ships with FitLog, and under
 * which licence
 * ═══════════════════════════════════════════════════════════════════════
 *
 *   npm run licenses          rewrite THIRD_PARTY_NOTICES.md
 *   npm run licenses:check    fail if a production dependency has a licence
 *                             this project cannot ship under (runs in CI)
 *
 * WHY: almost every licence FitLog depends on (MIT, ISC, BSD, Apache-2.0)
 * asks for one thing — keep the copyright and licence notice with the
 * software. This file is that notice. The check exists because the one kind
 * of licence that WOULD change what FitLog must do (strong copyleft such as
 * GPL/AGPL, or "source-available" licences) usually arrives unnoticed, three
 * levels deep in someone else's dependency.
 *
 * Reads package-lock.json only, so the result is the same on every machine
 * and operating system. Development-only packages are left out: they are not
 * part of what is deployed.
 */

import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUTPUT = join(ROOT, "THIRD_PARTY_NOTICES.md");

/** Packages whose package.json has no licence field, checked by hand. */
const VERIFIED_BY_HAND = {
  // Its LICENSE file is the MIT licence; the field is simply missing.
  "seq-queue": "MIT",
};

/** Permissive: keep the notice, nothing else is asked. */
const PERMISSIVE = /^(MIT|ISC|0BSD|BSD-2-Clause|BSD-3-Clause|Apache-2\.0|Unlicense|CC0-1\.0|BlueOak-1\.0\.0|Python-2\.0|CC-BY-4\.0)$/;

/**
 * Weak copyleft: fine to USE unmodified as a separate library, which is all
 * this project does. Changes to that library itself would have to be shared.
 *
 * EPL-2.0 belongs here with MPL-2.0: both are file-level copyleft. Using the
 * library unmodified is fine; changes to its own files would have to be
 * shared, and anyone who REDISTRIBUTES it (even unmodified) must keep its
 * licence and notices and say where its source is available — which is why
 * it is listed in THIRD_PARTY_NOTICES.md with its licence. It arrives through
 * the Prisma CLI's Studio (elkjs, a graph-layout library), a developer tool
 * that is installed with the CLI but never imported by, or shipped in, the app.
 */
const WEAK_COPYLEFT = /^(LGPL-[\d.]+(-only|-or-later)?|MPL-2\.0|EPL-2\.0)$/;

function classify(expression) {
  // SPDX expressions: "A AND B" needs every part to be acceptable, "A OR B"
  // lets us pick one. Parentheses only group, so they can be dropped here.
  const parts = (text, separator) =>
    text.replace(/[()]/g, "").split(separator).map((part) => part.trim());

  const single = (id) =>
    PERMISSIVE.test(id) ? "permissive" : WEAK_COPYLEFT.test(id) ? "weak-copyleft" : "blocked";

  const rank = { permissive: 0, "weak-copyleft": 1, blocked: 2 };
  const worst = (kinds) => kinds.reduce((a, b) => (rank[a] >= rank[b] ? a : b));
  const best = (kinds) => kinds.reduce((a, b) => (rank[a] <= rank[b] ? a : b));

  return best(
    parts(expression, / OR /i).map((choice) => worst(parts(choice, / AND /i).map(single)))
  );
}

function readProductionPackages() {
  const lock = JSON.parse(readFileSync(join(ROOT, "package-lock.json"), "utf8"));
  const seen = new Map();

  for (const [path, entry] of Object.entries(lock.packages)) {
    if (path === "" || entry.dev || entry.link) continue;

    const name = path.slice(path.lastIndexOf("node_modules/") + "node_modules/".length);
    let license = entry.license ?? VERIFIED_BY_HAND[name];

    if (!license) {
      // Older lockfile entries can lack the field: fall back to the package.
      const manifest = join(ROOT, path, "package.json");
      if (existsSync(manifest)) {
        license = JSON.parse(readFileSync(manifest, "utf8")).license;
      }
    }

    seen.set(`${name}@${entry.version}`, {
      name,
      version: entry.version,
      license: typeof license === "string" ? license : "UNKNOWN",
    });
  }

  return [...seen.values()].sort(
    (a, b) => a.name.localeCompare(b.name) || a.version.localeCompare(b.version)
  );
}

function render(packages) {
  const counts = new Map();
  for (const pkg of packages) counts.set(pkg.license, (counts.get(pkg.license) ?? 0) + 1);
  const summary = [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));

  const weak = packages.filter((pkg) => classify(pkg.license) === "weak-copyleft");

  return [
    "# Third-party notices",
    "",
    "FitLog is released under the [MIT licence](LICENSE). It is built on the open-source packages listed here, each under its own licence. This file is generated from `package-lock.json` by `npm run licenses`; do not edit it by hand.",
    "",
    "Only packages that are part of the deployed app are listed. Tools used only for development and testing are not.",
    "",
    "## Summary",
    "",
    "| Licence | Packages |",
    "|---|---|",
    ...summary.map(([license, count]) => `| ${license} | ${count} |`),
    "",
    "## Notes",
    "",
    weak.length > 0
      ? `- **Weak-copyleft packages (LGPL / MPL / EPL)** (${[...new Set(weak.map((pkg) => pkg.name.replace(/-(darwin|linux|linuxmusl|win32|wasm32).*$/, "")))].join(", ")}): used unmodified, as separate libraries — the image-processing binaries Next.js loads for image optimisation, and a graph-layout library inside the Prisma CLI's Studio tool. Their source is available from their own repositories.`
      : "- No LGPL, MPL or EPL packages.",
    "- **Fonts:** Inter and Outfit, under the SIL Open Font License 1.1, self-hosted by `next/font`.",
    "- **Icons:** Lucide, under the ISC licence.",
    "- The sharing and live-chat service has its own dependencies; see the `fitlog-django` repository.",
    "",
    "## Packages",
    "",
    "| Package | Version | Licence |",
    "|---|---|---|",
    ...packages.map((pkg) => `| ${pkg.name} | ${pkg.version} | ${pkg.license} |`),
    "",
  ].join("\n");
}

const packages = readProductionPackages();
const blocked = packages.filter((pkg) => classify(pkg.license) === "blocked");

if (blocked.length > 0) {
  console.error(
    "These production dependencies have a licence this project has not approved:\n" +
      blocked.map((pkg) => `  ${pkg.name}@${pkg.version}  —  ${pkg.license}`).join("\n") +
      "\n\nEither remove the dependency, or, after reading its licence, add it to " +
      "PERMISSIVE / WEAK_COPYLEFT / VERIFIED_BY_HAND in scripts/third-party-notices.mjs."
  );
  process.exit(1);
}

if (process.argv.includes("--check")) {
  console.log(`Licence check passed: ${packages.length} production packages.`);
} else {
  writeFileSync(OUTPUT, render(packages));
  console.log(`Wrote THIRD_PARTY_NOTICES.md (${packages.length} packages).`);
}
