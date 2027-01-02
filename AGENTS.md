# Working in drillbox

pnpm and Turborepo monorepo. `apps/web` (React, port 3001), `apps/server` (Express, port 3000),
`apps/docs` (Starlight). `packages/core` (rules), `db` (Drizzle), `auth` (Better Auth), `api` (oRPC
procedures), `mcp` (MCP server), `agent` (assistant), `ui` (shadcn/ui), `config` (TypeScript
config). Setup and deployment are in `README.md`.

## Layers

- `core` holds domain types, services, policy and the tools. It imports `zod` only and does no I/O:
  it declares ports, which `db` and `apps/server` implement.
- `mcp` and `agent` import only `core`. `auth` also imports `db`. `api` imports `core` and the types
  of `auth`.
- `apps/server/src/services.ts` is the only place that constructs services.
- `apps/web` holds no rules. What the configuration or a permission forbids, the server refuses,
  whatever the page shows.
- A tool added in `core/src/tools` appears in MCP, the assistant and its settings page.
- Instance settings belong in `core/src/config`, `drillbox.example.yml` and `docker-compose.yml`.

## Commands

- `pnpm test`, `pnpm test:integration`, `pnpm test:e2e`. The last two need Postgres.
- `pnpm check` (Biome, applies fixes), `pnpm check-types`, `pnpm build`.
- `pnpm knip` (run after `build`, which generates the route tree), `pnpm syncpack`,
  `pnpm depcruise`, `pnpm license-check`, `pnpm turbo boundaries`.

## Tests

- Work test-first: write a failing test, watch it fail for the expected reason, then write the code.
- A bug fix starts with a test that reproduces the bug.
- Aim for about 80% unit, 15% integration and 5% end-to-end tests. Push each behaviour down to the
  cheapest level that can prove it.
  - Unit (`*.test.ts[x]`, beside the code): no network or database.
  - Integration (`*.integration.test.ts`): the server against a real Postgres.
  - End-to-end (`apps/web/e2e`): a few critical user journeys in a browser.
- New code in a pull request needs 80% coverage, and overall coverage must not drop.

## Code

- Every oRPC procedure declares an `.output()` schema, and an `.input()` schema if it takes input.
  The API reference and the API change report are generated from them.
- Environment variables go in the owning app's `.env.schema`. `src/env.ts` is generated: run
  `pnpm env:generate`, never edit it by hand.
- Packages never import from apps, and apps never import from each other.

## Pull requests

- Branch from `main`, and use Conventional Commits for commits and titles.
- `main` only allows squash merges, so do not stack pull requests.
- Versions and `CHANGELOG.md` belong to release-please. Do not edit them by hand.
- Pin GitHub Actions to a commit SHA.
