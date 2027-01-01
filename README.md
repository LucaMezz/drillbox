<div align="center">

# drillbox

**A type-safe full-stack TypeScript monorepo: React, Express, oRPC, Drizzle and Better Auth.**

[![CI](https://github.com/LucaMezz/drillbox/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/LucaMezz/drillbox/actions/workflows/ci.yml)
[![Coverage](https://codecov.io/gh/LucaMezz/drillbox/branch/main/graph/badge.svg)](https://codecov.io/gh/LucaMezz/drillbox)
[![OSV-Scanner](https://github.com/LucaMezz/drillbox/actions/workflows/osv-scanner.yml/badge.svg?branch=main)](https://github.com/LucaMezz/drillbox/actions/workflows/osv-scanner.yml)
[![Release](https://img.shields.io/github/v/release/LucaMezz/drillbox)](https://github.com/LucaMezz/drillbox/releases)
[![Conventional Commits](https://img.shields.io/badge/Conventional%20Commits-1.0.0-fe5196)](https://www.conventionalcommits.org)

[Getting started](#getting-started) ·
[Testing](#testing) ·
[Deployment](#deployment) ·
[Contributing](#contributing)

</div>

> [!NOTE]
> drillbox is in early development. Anything may change before 1.0.

## Stack

| Area    | Tools                                                                  |
| ------- | ---------------------------------------------------------------------- |
| Web     | React, TanStack Router, Tailwind CSS, shadcn/ui, Vite                  |
| API     | Express, oRPC with OpenAPI, Better Auth                                |
| Data    | PostgreSQL, Drizzle ORM                                                |
| Docs    | Astro Starlight, with an API reference generated from the OpenAPI spec |
| Tooling | pnpm, Turborepo, Biome, Vitest, Playwright, Varlock                    |

The project was scaffolded with
[Better-T-Stack](https://github.com/AmanVarshney01/create-better-t-stack).

## Project structure

```text
drillbox/
├── apps/
│   ├── web/      # React frontend
│   ├── server/   # Express and oRPC backend
│   └── docs/     # Starlight documentation site
└── packages/
    ├── api/      # oRPC procedures and OpenAPI generation
    ├── auth/     # Better Auth configuration
    ├── db/       # Drizzle schema and client
    ├── ui/       # Shared components and styles
    └── config/   # Shared TypeScript configuration
```

## Getting started

You need Node.js 26 (see `.nvmrc`), pnpm 11 and Docker, or your own PostgreSQL.

1. Install the dependencies:

   ```bash
   pnpm install
   ```

2. Set the environment variables. `apps/server/.env` needs `DATABASE_URL`, `BETTER_AUTH_SECRET`,
   `BETTER_AUTH_URL` and `CORS_ORIGIN`, and `apps/web/.env` needs `VITE_SERVER_URL`. Each app's
   `.env.schema` is the full reference.

3. Start the database and apply the schema:

   ```bash
   pnpm db:start
   pnpm db:push
   ```

4. Start everything:

   ```bash
   pnpm dev
   ```

The web app runs at <http://localhost:3001> and the API at <http://localhost:3000>.

## Scripts

| Command                           | What it does                                                  |
| --------------------------------- | ------------------------------------------------------------- |
| `pnpm dev`                        | Start all apps in development mode                            |
| `pnpm dev:web`, `pnpm dev:server` | Start one app                                                 |
| `pnpm build`                      | Build all apps                                                |
| `pnpm check`                      | Format and lint with Biome, applying fixes                    |
| `pnpm check-types`                | Type check the workspace                                      |
| `pnpm db:push`                    | Push the schema to the database                               |
| `pnpm db:generate`                | Generate SQL migrations                                       |
| `pnpm db:migrate`                 | Run migrations                                                |
| `pnpm db:studio`                  | Open Drizzle Studio                                           |
| `pnpm auth:generate`              | Regenerate the auth schema after changing Better Auth options |
| `pnpm knip`                       | Find unused files, exports and dependencies                   |
| `pnpm syncpack`                   | Check dependency versions match                               |
| `pnpm depcruise`                  | Check dependency boundaries                                   |
| `pnpm license-check`              | Check dependency licenses                                     |

## Testing

| Level       | Command                 | Needs                                |
| ----------- | ----------------------- | ------------------------------------ |
| Unit        | `pnpm test`             | Nothing                              |
| Integration | `pnpm test:integration` | PostgreSQL                           |
| End-to-end  | `pnpm test:e2e`         | PostgreSQL and Playwright's Chromium |

Integration and end-to-end tests use the `drillbox_test` database on `localhost:5432`. Set
`TEST_DATABASE_URL` to use another one. Install the browser once with
`pnpm --filter web exec playwright install chromium`.

Development is test-first. The aim is about 80% unit, 15% integration and 5% end-to-end tests, and
new code in a pull request needs 80% coverage.

## Environment configuration

Each app owns its environment schema in `.env.schema`, and Varlock generates `src/env.ts` from it
during installation. Run `pnpm env:generate` after changing a schema. Commit schemas, and keep
secrets in ignored env files or your deployment platform. See
[Varlock's monorepo guide](https://varlock.dev/guides/monorepos/).

## Shared UI

shadcn/ui primitives live in `packages/ui`, with design tokens in
`packages/ui/src/styles/globals.css`. Add a shared component from the project root:

```bash
npx shadcn@latest add dialog -c packages/ui
```

Then import it:

```tsx
import { Button } from "@drillbox/ui/components/button";
```

Run the shadcn CLI from `apps/web` for blocks only the web app uses.

## Deployment

Docker Compose builds and runs the web app, the server and PostgreSQL:

| Command             | What it does              |
| ------------------- | ------------------------- |
| `pnpm docker:build` | Build the images          |
| `pnpm docker:up`    | Build and start the stack |
| `pnpm docker:logs`  | Follow the logs           |
| `pnpm docker:down`  | Stop the stack            |

Variables come from each app's `.env` file and are overridden in `docker-compose.yml` for container
networking. Public web variables are baked into the web build.

## Contributing

- Open a pull request against `main`. Pull requests are squash merged.
- Commit messages and pull request titles follow
  [Conventional Commits](https://www.conventionalcommits.org).
- CI runs linting, dependency checks, type checks, tests, builds and Docker image builds. It also
  reports changes to the public API contract.

### Releases

release-please keeps a release pull request open, with one version and changelog for the whole
repository. Merging it tags the release. It needs a `RELEASE_PLEASE_TOKEN` repository secret with
contents and pull requests write access.

To version a component separately later, add it under `packages` in `release-please-config.json`
and in `.release-please-manifest.json`, and list its path in `exclude-paths` on `"."`.
