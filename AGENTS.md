# AGENTS.md

Next.js 16 (App Router, Turbopack) + React 19 + TypeScript frontend for Statistics Norway's metadata (variable definitions, classifications, datadoc). Path alias `@/*` -> `src/*`.

## Shared TypeScript guidance

For TypeScript work, read this repository's guidance first. Resolve Home from `METADATA_SYSTEM_HOME` when explicitly set; otherwise use the harness-selected existing Home, without inferring it from parent directories. Read Home's `AGENTS.md`, then its `docs/standards/typescript.md`. Use Home-relative paths for shared documents. For ADR work, use the [canonical ADR format](https://github.com/statisticsnorway/metadata-system/blob/main/docs/adr-format.md). If a Home clone is needed, use a harness-selected location; use `METADATA_REPOS_ROOT` for repository clone roots when applicable. If required guidance is unavailable, report it and activate a Home revision containing it before proceeding. Portal architecture, domain, security, and tooling details below remain local and authoritative.

## Commands

```bash
pnpm dev                  # dev server on :3000 (uses .env)
pnpm dev:test             # NODE_ENV=test dev server (loads .env.test, static data)
pnpm lint:check / lint:fix    # biome check
pnpm format:check / format:fix
pnpm lint:dead-code       # fallow dead-code
pnpm next typegen         # required BEFORE tsc (generates .next/types)
pnpm types:check          # tsc --noEmit
pnpm test                 # vitest; coverage is ALWAYS on (writes ./coverage)
pnpm test:watch
pnpm test:e2e             # playwright; boots TWO servers (:3000 auth, :8000 unauth)
pnpm test:e2e:accessibility / :headed / :ui / :generate
```

## Skills

- Skills for this project are stored in `.agents/skills`

### Playwright

- `playwright-cli` (`.agents/skills/playwright-cli`): use for browser automation and fast UI checks (open pages, inspect snapshots, click through flows, debug Playwright behavior).
- The executable is installed in the project, prepend `pnpm exec` to all skill commands.
- IMPORTANT: Only access the local running dev server for this project on http://localhost. Under no circumstances shall you access any other web resources of any kind.
- Prefer this skill when the task is interactive frontend validation or reproducing issues in the running app; prefer regular `pnpm test:e2e*` commands for full regression test runs.

## Environment & static data

- `.env` (tracked, base), `.env.test` (tracked, applies when `NODE_ENV=test`), `.env.local` (untracked). Next.js load order applies.
- Every data source has a toggle: `VARDEF_USE_STATIC_DATA`, `DATADOC_USE_STATIC_DATA`, `KLASS_USE_STATIC_DATA`, `KLASS_SEARCH_USE_STATIC_DATA`, `KLASS_SUBSCRIBER_USE_STATIC_DATA`. `.env` defaults these to `false` (live APIs); `.env.test` sets them `true`. All e2e/CI run on static data.
- Static fixtures live in `src/static-data/*.json`, served through `src/utils/mock-data.ts`. Codes are only mocked for klass id `2003`.
- `DANGEROUSLY_DISABLE_USER_AUTH=true` + `IS_AUTHENTICATED=true` skips auth in test mode; the unauth e2e server runs `IS_AUTHENTICATED=false`.

## Architecture

- Server-only data access in `src/libs/data/*` wraps the generated OpenAPI clients and switches between static mock data and live APIs via the env toggles. Server modules must stay `'use server'`.
- Generated clients (`typescript-fetch`) live in `src/libs/data-access/{variable-definitions,klass,datadoc}/*`. Generated in `datadoc/` too. Do NOT hand-edit; regenerate via `pnpm codegen:vardef-internal`, `pnpm codegen:klass`, `pnpm codegen:datadoc` (specs in `openapitools.json`).
- `src/libs/data-access/**` is excluded from lint, format, pre-commit, and coverage — don't fight that.
- Auth: JWT from request headers via jose (`src/libs/auth/`), falling back to `SSB_DATAPORTAL_JWT_TOKEN` env or M2M (`VARDEF_USE_M2M_TOKEN`). Keycloak login/logout via `NEXT_PUBLIC_LOGIN_URL`/`NEXT_PUBLIC_LOGOUT_URL`.
- Logging with pino: `src/libs/logger/` — use `createLoggerWithBindings`, never `console` (biome `noConsole` errors).
- Variable-definitions search page persists `q`, `subjects`, `status`, `sort`, `page` in URL query params (nuqs).
- Styling: shared CSS vars/utilities in `src/app/global.css`; component styles in co-located `*.module.css`; typography via SSB classes `primaryHeading` / `secondaryHeading`.
- SVG imports compile through `@svgr/webpack` (configured in `next.config.ts`).

## Tests

- Unit tests: co-located next to the component, named `<componentName>.spec.tsx` (vitest + Testing Library + jsdom).
- E2E: `e2e/*.spec.ts` (Playwright, `data-testid` attribute, locale `nb-NO`). Fixtures in `e2e/fixtures/`, helpers in `e2e/utils/`.
- Accessibility e2e tests MUST include `accessibility` in the filename and use axe `.withRules([...])` (see README).
- E2E `webServer` always sets `reuseExistingServer: false` and starts both an authenticated (:3000) and unauthenticated (:8000) server. To test against live APIs, change the webserver command in `playwright.config.ts` to `pnpm dev` — don't commit that.
- When analyzing local e2e test failures, prefer obtaining generated reports from the `.md` files in `playwright-report/data` over rerunning time consuming tests
- CI shards e2e across 4 workers; `test-results/`, `playwright-report/`, `results/`, `coverage/` are regenerated artifacts.

## Conventions & gotchas

- TypeScript lint and formatting use Biome; follow the repository configuration. `src/libs/data-access/**` is excluded from lint, format, pre-commit, and coverage — don't fight that.
- pnpm only (devEngines 11.9.0). `pnpm-workspace.yaml` enforces `minimumReleaseAge: 10080` (7 days) on new deps and an `allowBuilds` whitelist — new dependencies with install scripts must be added there.
- Pre-commit (biome format+lint) is installed via `uv tool install pre-commit`; it excludes snapshots and `src/libs/data-access/`.
- CI runs: lint -> format -> dead-code -> `next typegen` + `tsc` -> prod build -> vitest coverage -> sharded playwright -> SonarQube. Verify all before pushing.
- Releases: `pnpm version patch|minor|major`, commit `Bump version x.x.x -> y.y.y`, merge PR to main. Docker build uses `output: 'standalone'` + distroless runner.

<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
