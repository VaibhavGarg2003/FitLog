# Third-party notices

FitLog is released under the [MIT licence](LICENSE). It is built on the open-source packages listed here, each under its own licence. This file is generated from `package-lock.json` by `npm run licenses`; do not edit it by hand.

Only packages that are part of the deployed app are listed. Tools used only for development and testing are not.

## Summary

| Licence | Packages |
|---|---|
| MIT | 180 |
| Apache-2.0 | 40 |
| ISC | 30 |
| LGPL-3.0-or-later | 10 |
| BSD-3-Clause | 4 |
| Apache-2.0 AND LGPL-3.0-or-later | 3 |
| Unlicense | 2 |
| 0BSD | 1 |
| Apache-2.0 AND LGPL-3.0-or-later AND MIT | 1 |
| BSD-2-Clause | 1 |
| CC-BY-4.0 | 1 |
| EPL-2.0 | 1 |
| MIT and ISC | 1 |
| MIT AND ISC | 1 |

## Notes

- **Weak-copyleft packages (LGPL / MPL / EPL)** (@img/sharp-libvips, @img/sharp, elkjs): used unmodified, as separate libraries — the image-processing binaries Next.js loads for image optimisation, and a graph-layout library inside the Prisma CLI's Studio tool. Their source is available from their own repositories.
- **Fonts:** Inter and Outfit, under the SIL Open Font License 1.1, self-hosted by `next/font`.
- **Icons:** Lucide, under the ISC licence.
- The sharing and live-chat service has its own dependencies; see the `fitlog-django` repository.

## Packages

| Package | Version | Licence |
|---|---|---|
| @electric-sql/pglite | 0.4.3 | Apache-2.0 |
| @electric-sql/pglite-socket | 0.1.3 | Apache-2.0 |
| @electric-sql/pglite-tools | 0.3.3 | Apache-2.0 |
| @emnapi/runtime | 1.11.3 | MIT |
| @hookform/resolvers | 5.4.0 | MIT |
| @img/colour | 1.1.0 | MIT |
| @img/sharp-darwin-arm64 | 0.35.6 | Apache-2.0 |
| @img/sharp-darwin-x64 | 0.35.6 | Apache-2.0 |
| @img/sharp-freebsd-wasm32 | 0.35.6 | Apache-2.0 |
| @img/sharp-libvips-darwin-arm64 | 1.3.5 | LGPL-3.0-or-later |
| @img/sharp-libvips-darwin-x64 | 1.3.5 | LGPL-3.0-or-later |
| @img/sharp-libvips-linux-arm | 1.3.5 | LGPL-3.0-or-later |
| @img/sharp-libvips-linux-arm64 | 1.3.5 | LGPL-3.0-or-later |
| @img/sharp-libvips-linux-ppc64 | 1.3.5 | LGPL-3.0-or-later |
| @img/sharp-libvips-linux-riscv64 | 1.3.5 | LGPL-3.0-or-later |
| @img/sharp-libvips-linux-s390x | 1.3.5 | LGPL-3.0-or-later |
| @img/sharp-libvips-linux-x64 | 1.3.5 | LGPL-3.0-or-later |
| @img/sharp-libvips-linuxmusl-arm64 | 1.3.5 | LGPL-3.0-or-later |
| @img/sharp-libvips-linuxmusl-x64 | 1.3.5 | LGPL-3.0-or-later |
| @img/sharp-linux-arm | 0.35.6 | Apache-2.0 |
| @img/sharp-linux-arm64 | 0.35.6 | Apache-2.0 |
| @img/sharp-linux-ppc64 | 0.35.6 | Apache-2.0 |
| @img/sharp-linux-riscv64 | 0.35.6 | Apache-2.0 |
| @img/sharp-linux-s390x | 0.35.6 | Apache-2.0 |
| @img/sharp-linux-x64 | 0.35.6 | Apache-2.0 |
| @img/sharp-linuxmusl-arm64 | 0.35.6 | Apache-2.0 |
| @img/sharp-linuxmusl-x64 | 0.35.6 | Apache-2.0 |
| @img/sharp-wasm32 | 0.35.6 | Apache-2.0 AND LGPL-3.0-or-later AND MIT |
| @img/sharp-webcontainers-wasm32 | 0.35.6 | Apache-2.0 |
| @img/sharp-win32-arm64 | 0.35.6 | Apache-2.0 AND LGPL-3.0-or-later |
| @img/sharp-win32-ia32 | 0.35.6 | Apache-2.0 AND LGPL-3.0-or-later |
| @img/sharp-win32-x64 | 0.35.6 | Apache-2.0 AND LGPL-3.0-or-later |
| @marsidev/react-turnstile | 1.5.3 | MIT |
| @next/env | 16.5.1 | MIT |
| @next/safe-image-optimization | 0.0.5 | MIT |
| @next/safe-image-optimization-darwin-arm64 | 0.0.5 | MIT |
| @next/safe-image-optimization-darwin-x64 | 0.0.5 | MIT |
| @next/safe-image-optimization-freebsd-wasm | 0.0.5 | MIT |
| @next/safe-image-optimization-linux-arm64-gnu | 0.0.5 | MIT |
| @next/safe-image-optimization-linux-arm64-musl | 0.0.5 | MIT |
| @next/safe-image-optimization-linux-riscv64-gnu | 0.0.5 | MIT |
| @next/safe-image-optimization-linux-x64-gnu | 0.0.5 | MIT |
| @next/safe-image-optimization-linux-x64-musl | 0.0.5 | MIT |
| @next/safe-image-optimization-webcontainers-wasm | 0.0.5 | MIT |
| @next/safe-image-optimization-win32-arm64-msvc | 0.0.5 | MIT |
| @next/safe-image-optimization-win32-x64-msvc | 0.0.5 | MIT |
| @next/swc-darwin-arm64 | 16.5.1 | MIT |
| @next/swc-darwin-x64 | 16.5.1 | MIT |
| @next/swc-linux-arm64-gnu | 16.5.1 | MIT |
| @next/swc-linux-arm64-musl | 16.5.1 | MIT |
| @next/swc-linux-x64-gnu | 16.5.1 | MIT |
| @next/swc-linux-x64-musl | 16.5.1 | MIT |
| @next/swc-win32-arm64-msvc | 16.5.1 | MIT |
| @next/swc-win32-x64-msvc | 16.5.1 | MIT |
| @opentelemetry/api | 1.9.1 | Apache-2.0 |
| @prisma/adapter-pg | 7.8.0 | Apache-2.0 |
| @prisma/client | 7.8.0 | Apache-2.0 |
| @prisma/client-runtime-utils | 7.8.0 | Apache-2.0 |
| @prisma/config | 7.10.1 | Apache-2.0 |
| @prisma/debug | 7.10.1 | Apache-2.0 |
| @prisma/debug | 7.2.0 | Apache-2.0 |
| @prisma/debug | 7.8.0 | Apache-2.0 |
| @prisma/dev | 0.24.17 | ISC |
| @prisma/driver-adapter-utils | 7.8.0 | Apache-2.0 |
| @prisma/engines | 7.10.1 | Apache-2.0 |
| @prisma/engines-version | 8.1.0-1.d1b3f377ca835d73fd50954a5e22128b9ebdd6b8 | Apache-2.0 |
| @prisma/fetch-engine | 7.10.1 | Apache-2.0 |
| @prisma/get-platform | 7.10.1 | Apache-2.0 |
| @prisma/get-platform | 7.2.0 | Apache-2.0 |
| @prisma/query-plan-executor | 7.2.0 | Apache-2.0 |
| @prisma/streams-local | 0.1.11 | Apache-2.0 |
| @prisma/studio-core | 0.33.0 | Apache-2.0 |
| @radix-ui/primitive | 1.1.3 | MIT |
| @radix-ui/react-compose-refs | 1.1.2 | MIT |
| @radix-ui/react-primitive | 2.1.3 | MIT |
| @radix-ui/react-slot | 1.2.3 | MIT |
| @radix-ui/react-toggle | 1.1.10 | MIT |
| @radix-ui/react-use-controllable-state | 1.2.2 | MIT |
| @radix-ui/react-use-effect-event | 0.0.2 | MIT |
| @radix-ui/react-use-layout-effect | 1.1.1 | MIT |
| @reduxjs/toolkit | 2.12.0 | MIT |
| @standard-schema/spec | 1.1.0 | MIT |
| @standard-schema/utils | 0.3.0 | MIT |
| @supabase/auth-js | 2.110.0 | MIT |
| @supabase/functions-js | 2.110.0 | MIT |
| @supabase/phoenix | 0.4.4 | MIT |
| @supabase/postgrest-js | 2.110.0 | MIT |
| @supabase/realtime-js | 2.110.0 | MIT |
| @supabase/ssr | 0.12.0 | MIT |
| @supabase/storage-js | 2.110.0 | MIT |
| @supabase/supabase-js | 2.110.0 | MIT |
| @swc/helpers | 0.5.24 | Apache-2.0 |
| @tanstack/query-core | 5.101.2 | MIT |
| @tanstack/react-query | 5.101.2 | MIT |
| @types/d3-array | 3.0.3 | MIT |
| @types/d3-array | 3.2.2 | MIT |
| @types/d3-color | 3.1.0 | MIT |
| @types/d3-color | 3.1.3 | MIT |
| @types/d3-delaunay | 6.0.1 | MIT |
| @types/d3-ease | 3.0.2 | MIT |
| @types/d3-format | 3.0.1 | MIT |
| @types/d3-geo | 3.1.0 | MIT |
| @types/d3-interpolate | 3.0.1 | MIT |
| @types/d3-interpolate | 3.0.4 | MIT |
| @types/d3-path | 3.1.1 | MIT |
| @types/d3-scale | 4.0.2 | MIT |
| @types/d3-scale | 4.0.9 | MIT |
| @types/d3-shape | 3.1.7 | MIT |
| @types/d3-shape | 3.1.8 | MIT |
| @types/d3-time | 3.0.0 | MIT |
| @types/d3-time | 3.0.4 | MIT |
| @types/d3-time-format | 2.1.0 | MIT |
| @types/d3-timer | 3.0.2 | MIT |
| @types/geojson | 7946.0.16 | MIT |
| @types/lodash | 4.17.28 | MIT |
| @types/node | 20.19.43 | MIT |
| @types/pg | 8.20.0 | MIT |
| @types/react | 19.2.17 | MIT |
| @types/react-dom | 19.2.3 | MIT |
| @types/use-sync-external-store | 0.0.6 | MIT |
| @upstash/core-analytics | 0.0.10 | MIT |
| @upstash/ratelimit | 2.0.8 | MIT |
| @upstash/redis | 1.38.0 | MIT |
| @visx/curve | 4.0.1-alpha.0 | MIT |
| @visx/event | 4.0.1-alpha.0 | MIT |
| @visx/grid | 4.0.1-alpha.0 | MIT |
| @visx/group | 4.0.1-alpha.0 | MIT |
| @visx/point | 4.0.1-alpha.0 | MIT |
| @visx/responsive | 4.0.1-alpha.0 | MIT |
| @visx/scale | 4.0.1-alpha.0 | MIT |
| @visx/shape | 4.0.1-alpha.0 | MIT |
| @visx/vendor | 4.0.0-alpha.0 | MIT and ISC |
| ajv | 8.20.0 | MIT |
| aws-ssl-profiles | 1.1.2 | MIT |
| baseline-browser-mapping | 2.11.44 | Apache-2.0 |
| better-result | 2.10.0 | MIT |
| c12 | 3.3.4 | MIT |
| caniuse-lite | 1.0.30001833 | CC-BY-4.0 |
| chokidar | 5.0.0 | MIT |
| class-variance-authority | 0.7.1 | Apache-2.0 |
| classnames | 2.5.1 | MIT |
| client-only | 0.0.1 | MIT |
| clsx | 2.1.1 | MIT |
| confbox | 0.2.4 | MIT |
| confbox | 0.3.2 | MIT |
| cookie | 1.1.1 | MIT |
| cross-spawn | 7.1.2 | MIT |
| csstype | 3.2.3 | MIT |
| d3-array | 3.2.1 | ISC |
| d3-array | 3.2.4 | ISC |
| d3-color | 3.1.0 | ISC |
| d3-delaunay | 6.0.2 | ISC |
| d3-ease | 3.0.1 | BSD-3-Clause |
| d3-format | 3.1.0 | ISC |
| d3-format | 3.1.2 | ISC |
| d3-geo | 3.1.0 | ISC |
| d3-interpolate | 3.0.1 | ISC |
| d3-path | 3.1.0 | ISC |
| d3-scale | 4.0.2 | ISC |
| d3-shape | 3.2.0 | ISC |
| d3-time | 3.1.0 | ISC |
| d3-time-format | 4.1.0 | ISC |
| d3-timer | 3.0.1 | ISC |
| decimal.js-light | 2.5.1 | MIT |
| deepmerge-ts | 8.0.2 | BSD-3-Clause |
| defu | 6.1.7 | MIT |
| delaunator | 5.1.0 | ISC |
| destr | 2.0.5 | MIT |
| detect-libc | 2.1.2 | Apache-2.0 |
| dotenv | 17.4.2 | BSD-2-Clause |
| effect | 3.22.6 | MIT |
| elkjs | 0.11.1 | EPL-2.0 |
| empathic | 2.0.0 | MIT |
| env-paths | 3.0.0 | MIT |
| es-toolkit | 1.49.0 | MIT |
| eventemitter3 | 5.0.4 | MIT |
| exsolve | 1.3.1 | MIT |
| fast-check | 3.23.2 | MIT |
| fast-decode-uri-component | 1.0.1 | MIT |
| fast-deep-equal | 3.1.3 | MIT |
| fast-querystring | 1.1.2 | MIT |
| fast-uri | 3.1.9 | BSD-3-Clause |
| find-my-way | 9.7.0 | MIT |
| foreground-child | 3.3.1 | ISC |
| generate-function | 2.3.1 | MIT |
| get-port-please | 3.2.0 | MIT |
| giget | 3.3.2 | MIT |
| graceful-fs | 4.2.11 | ISC |
| grammex | 3.1.13 | MIT |
| graphmatch | 1.1.1 | MIT |
| iceberg-js | 0.8.1 | MIT |
| iconv-lite | 0.7.3 | MIT |
| idb | 8.0.3 | ISC |
| immer | 11.1.9 | MIT |
| internmap | 2.0.3 | ISC |
| is-property | 1.0.2 | MIT |
| isexe | 2.0.0 | ISC |
| jiti | 2.7.0 | MIT |
| json-schema-traverse | 1.0.0 | MIT |
| lodash | 4.18.1 | MIT |
| long | 5.3.2 | Apache-2.0 |
| lru.min | 1.1.5 | MIT |
| lucide-react | 1.23.0 | ISC |
| mysql2 | 3.24.4 | MIT |
| named-placeholders | 1.1.6 | MIT |
| nanoid | 3.3.20 | MIT |
| next | 16.5.1 | MIT |
| ohash | 2.0.12 | MIT |
| path-key | 3.1.1 | MIT |
| pathe | 2.0.3 | MIT |
| perfect-debounce | 2.1.0 | MIT |
| pg | 8.22.0 | MIT |
| pg-cloudflare | 1.4.0 | MIT |
| pg-connection-string | 2.14.0 | MIT |
| pg-int8 | 1.0.1 | ISC |
| pg-pool | 3.14.0 | MIT |
| pg-protocol | 1.15.0 | MIT |
| pg-types | 2.2.0 | MIT |
| pgpass | 1.0.5 | MIT |
| picocolors | 1.1.1 | ISC |
| pkg-types | 2.4.0 | MIT |
| postcss | 8.5.23 | MIT |
| postgres | 3.4.7 | Unlicense |
| postgres-array | 2.0.0 | MIT |
| postgres-array | 3.0.4 | MIT |
| postgres-bytea | 1.0.1 | MIT |
| postgres-date | 1.0.7 | MIT |
| postgres-interval | 1.2.0 | MIT |
| prisma | 7.10.1 | Apache-2.0 |
| proper-lockfile | 4.1.2 | MIT |
| pure-rand | 6.1.0 | MIT |
| qrcode.react | 4.2.0 | ISC |
| rc9 | 3.1.0 | MIT |
| react | 19.2.4 | MIT |
| react-dom | 19.2.4 | MIT |
| react-hook-form | 7.80.0 | MIT |
| react-is | 16.13.1 | MIT |
| react-redux | 9.3.0 | MIT |
| readdirp | 5.1.1 | MIT |
| recharts | 3.9.1 | MIT |
| redux | 5.0.1 | MIT |
| redux-thunk | 3.1.0 | MIT |
| remeda | 2.33.4 | MIT |
| require-from-string | 2.0.2 | MIT |
| reselect | 5.2.0 | MIT |
| ret | 0.5.1 | MIT |
| retry | 0.12.0 | MIT |
| robust-predicates | 3.0.3 | Unlicense |
| safe-regex2 | 5.1.2 | MIT |
| safer-buffer | 2.1.2 | MIT |
| scheduler | 0.27.0 | MIT |
| semver | 7.8.6 | ISC |
| sharp | 0.35.6 | Apache-2.0 |
| shebang-command | 2.0.0 | MIT |
| shebang-regex | 3.0.0 | MIT |
| signal-exit | 3.0.7 | ISC |
| signal-exit | 4.1.0 | ISC |
| source-map-js | 1.3.0 | BSD-3-Clause |
| split2 | 4.2.0 | ISC |
| sql-escaper | 1.10.5 | MIT |
| std-env | 3.10.0 | MIT |
| styled-jsx | 5.1.6 | MIT |
| tailwind-merge | 3.6.0 | MIT |
| tiny-invariant | 1.3.3 | MIT |
| tslib | 2.8.1 | 0BSD |
| typescript | 5.9.3 | Apache-2.0 |
| uncrypto | 0.1.3 | MIT |
| undici-types | 6.21.0 | MIT |
| use-sync-external-store | 1.6.0 | MIT |
| valibot | 1.4.2 | MIT |
| victory-vendor | 37.3.6 | MIT AND ISC |
| which | 2.0.2 | ISC |
| xtend | 4.0.2 | MIT |
| zeptomatch | 2.1.0 | MIT |
| zod | 4.6.7 | MIT |
| zustand | 5.0.14 | MIT |
