/**
 * The public base URL of this deployment, for robots.txt, the sitemap and
 * absolute metadata links. Vercel sets VERCEL_PROJECT_PRODUCTION_URL to the
 * production domain; NEXT_PUBLIC_SITE_URL overrides it if ever needed.
 */
export function siteUrl(env: Record<string, string | undefined> = process.env): string {
  const explicit = env.NEXT_PUBLIC_SITE_URL?.trim().replace(/\/+$/, "");
  if (explicit) return explicit;
  const vercel = env.VERCEL_PROJECT_PRODUCTION_URL?.trim();
  return vercel ? `https://${vercel}` : "http://localhost:3000";
}
