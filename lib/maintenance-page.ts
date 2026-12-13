/**
 * The page shown while MAINTENANCE_MODE is on (proxy.ts).
 *
 * Plain HTML returned straight from the proxy, NOT a Next.js page: a
 * rewritten page is rendered with status 200 whatever the proxy asked for,
 * and during maintenance monitors and crawlers must see 503 + Retry-After
 * (Codex review, launch round 3). Self-contained (inline styles, no scripts)
 * because nothing else of the app should load while the database is restored.
 */

export const MAINTENANCE_HTML = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>Under maintenance — FitLog</title>
<style>
  :root { color-scheme: dark; }
  body { margin: 0; min-height: 100dvh; display: grid; place-items: center; padding: 16px;
         font-family: system-ui, -apple-system, "Segoe UI", sans-serif;
         background: #0c0f14; color: #eef1f5; }
  main { max-width: 360px; text-align: center; }
  h1 { font-size: 22px; margin: 0 0 12px; }
  p { color: #b4bcc8; line-height: 1.5; margin: 0 0 16px; }
  a { color: #4f8ff7; }
</style>
</head>
<body>
<main>
  <h1>FitLog is under maintenance</h1>
  <p>We&#8217;re working on the app and will be back shortly. Nothing you logged is lost.</p>
  <a href="/">Back to the home page</a>
</main>
</body>
</html>`;
