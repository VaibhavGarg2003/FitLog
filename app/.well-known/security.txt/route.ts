/**
 * GET /.well-known/security.txt — where to report a security problem
 *
 * The standard place (RFC 9116) a security researcher looks before they
 * decide whether to tell you about a hole or tell the internet.
 *
 * Built from LEGAL_CONTACT_EMAIL so the address lives in one place. Static:
 * generated once per build. `Expires` is required by the RFC and is set six
 * months after the build, so every deploy renews it; a file that outlives
 * six months without a deploy is correctly treated as stale.
 */

import { REPO_URL, legalContactEmail } from "@/lib/legal/config";

export const dynamic = "force-static";

const SIX_MONTHS_MS = 182 * 24 * 60 * 60 * 1000;

export function GET() {
  const email = legalContactEmail();
  const expires = new Date(Date.now() + SIX_MONTHS_MS).toISOString();

  const lines = [
    // No address configured (local / preview): point at GitHub's private
    // reporting form rather than publish a file with no Contact at all.
    email ? `Contact: mailto:${email}` : null,
    `Contact: ${REPO_URL}/security/advisories/new`,
    `Expires: ${expires}`,
    "Preferred-Languages: en",
    `Policy: ${REPO_URL}/blob/main/SECURITY.md`,
  ].filter((line): line is string => line !== null);

  return new Response(lines.join("\n") + "\n", {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
}
