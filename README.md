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
| API     | Express, oRPC with OpenAPI, Better Auth, MCP                           |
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
    ├── core/     # Rules and services, without frameworks or I/O
    ├── db/       # Drizzle schema, migrations and repositories
    ├── auth/     # Better Auth, built from the instance configuration
    ├── api/      # oRPC procedures and OpenAPI generation
    ├── mcp/      # MCP server over the tools in core
    ├── agent/    # Assistant: model provider and tool loop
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

3. Start the database. The server applies the migrations when it starts.

   ```bash
   pnpm db:start
   ```

   A database filled by `pnpm db:push` has no migration history, so the server cannot start on it.
   Recreate it first, with `docker compose down --volumes`. This deletes the data in it.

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

`pnpm auth:generate` leaves out `withTimezone: true` on the timestamps, and the reference from
`apikey.reference_id` to `user.id`. Put both back, or the migration check fails and the keys of a
deleted user remain.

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

`apps/server/.env` must set `BETTER_AUTH_SECRET`. Everything else goes in a `.env` file beside
`docker-compose.yml`. Set `DRILLBOX_PUBLIC_URL` there to the address people open, such as
`http://192.168.1.20:3001`. It defaults to `http://localhost:3001`, and signing in from any other
address is refused. Run `pnpm docker:up` again after changing a `.env` file. The images hold no
settings, so the public URL can change without a new build.

> [!WARNING]
> v0.1.0 created its tables with `pnpm db:push`, without a migration history, and later servers cannot
> start on such a database. To upgrade, recreate it with `docker compose down --volumes`, then run
> `pnpm docker:up`. This deletes all accounts and other data.

Only the web container can be reached from other machines. It passes API requests on to the server.
PostgreSQL is published on `127.0.0.1:5432`, for development on the host.

Behind a reverse proxy, such as one that adds HTTPS, set `DRILLBOX_TRUSTED_PROXIES` to its address or
CIDR range as the web container sees it. The container's log shows that address on each request. For
a proxy on the Docker host it is usually the gateway of the Compose network. Otherwise all visitors
share one sign-in limit.

### Configuring an instance

Sign-up, password login, SSO providers, SMTP, the first admin and the assistant are set with
`DRILLBOX_*`, `SMTP_*` and `ASSISTANT_*` variables, or in a YAML file, which can also hold several
SSO providers. [`drillbox.example.yml`](drillbox.example.yml) describes every setting and its
variable. To use a file, copy it to `drillbox.yml` and set `DRILLBOX_CONFIG_FILE=./drillbox.yml`.
The server reads the file when it starts, so run `docker compose restart server` after editing it.

For example, this allows SSO only:

```bash
DRILLBOX_PUBLIC_URL=https://drillbox.example.com
DRILLBOX_PASSWORD_LOGIN=false
DRILLBOX_SSO_ID=authentik
DRILLBOX_SSO_NAME=Authentik
DRILLBOX_SSO_ISSUER=https://auth.example.com/application/o/drillbox/
DRILLBOX_SSO_CLIENT_ID=drillbox
DRILLBOX_SSO_CLIENT_SECRET=change-me
```

Register `<public URL>/api/auth/callback/<SSO id>` as the redirect URI at the provider. The server
stops at startup, and names the setting, if the configuration is invalid.

If people already have accounts with a password, have each of them link the provider under Settings,
Account before you turn password login off. Otherwise an account whose email was never verified cannot
sign in any more. The server warns about accounts without a link when it starts. To let them back in,
turn password login on again until they have linked the provider.

The provider must report the email address as verified (`email_verified`) for linking and for
`DRILLBOX_ALLOWED_EMAIL_DOMAINS`. Authentik does not by default. The
[configuration guide](apps/docs/src/content/docs/guides/configuration.md#verified-email-addresses)
says how to change that.

The server creates the admin of `DRILLBOX_ADMIN_*` at every start if no account has that email. Remove
those settings once you have signed in, or the admin returns after you delete the account or change its
email.

The settings people change most:

| To                                 | Set                                                          |
| ---------------------------------- | ------------------------------------------------------------ |
| Stop all new accounts              | `DRILLBOX_SIGNUP=false`                                      |
| Stop password sign-up, but not SSO | `DRILLBOX_PASSWORD_SIGNUP=false`                             |
| Allow SSO only                     | `DRILLBOX_PASSWORD_LOGIN=false`                              |
| Create the first account           | `DRILLBOX_ADMIN_NAME`, `_EMAIL` and `_PASSWORD`              |
| Send mail, such as password resets | `SMTP_HOST`, `SMTP_FROM` and the other `SMTP_*`              |
| Turn off MCP                       | `DRILLBOX_MCP=false`                                         |
| Add an assistant                   | `ASSISTANT_BASE_URL`, `ASSISTANT_MODEL`, `ASSISTANT_API_KEY` |

### Connecting an app over MCP

Point the app at `<public URL>/mcp`. On HTTPS or localhost it asks you to sign in and choose what it
may do. Settings, Connected apps lists the apps you let in.

An app that cannot sign in takes an access key instead: create one on the same page and send it as a
bearer token. A key or a signed-in app can do only what you allowed it. The tool settings under
Settings, Assistant apply to the assistant alone.

Apps that cannot identify themselves by a metadata address need
`DRILLBOX_MCP_DYNAMIC_REGISTRATION=true`, which lets anyone who reaches the server register an app.
Changing `BETTER_AUTH_SECRET` also means emptying the `jwks` table, whose keys are encrypted with it.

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
