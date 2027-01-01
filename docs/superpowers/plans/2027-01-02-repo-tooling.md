# Repo Tooling, CI and Releases Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add release-please, commitlint, knip, syncpack and a CI workflow that enforces them.

**Architecture:** Each tool gets a root config and a root script. CI calls those same scripts, so local and CI results match.

**Tech Stack:** pnpm 11.5.2, Turborepo, Biome 2, Husky 9, knip 6.59, syncpack 15.6, commitlint 21.3, release-please, GitHub Actions.

**Spec:** `docs/superpowers/specs/2027-01-02-repo-tooling-design.md`

## Global Constraints

- One version and one changelog for the whole repository.
- Node 26, matching the Dockerfiles; pnpm from `packageManager`.
- Commits: Conventional Commits, no attribution lines, never `--no-verify`.
- Do not read `.env` or `.env.*` files, including `.env.schema` (denied by user settings).
- Delivery: three branches, stacked in order: `style/lint-fixes` (Task 1), `chore/repo-checks` (Tasks 2-4), `ci/workflows-and-releases` (Tasks 5-6). There is no remote, so no PRs are opened; do not create a GitHub repository.
- Use the latest major of each GitHub Action; check it when writing the workflow.

## Review Focus

- Release PR: release-please rewrites the manifest and changelog with its own formatting; `biome ci` must still pass.
- PR title containing quotes or `$(...)`: must reach commitlint as data (pass through `env:`), never interpolated into `run:`.
- Fork or first run without the `RELEASE_PLEASE_TOKEN` secret: the release job should fail with a message naming the secret.
- CI runner has no `.env` files: install, type check, build and Docker build must still work with placeholder values.
- Merge commits and the `chore(main): release x.y.z` commit: commitlint must accept them.

---

### Task 1: Make `biome ci` pass

**Files:** Modify: files reported by `pnpm exec biome ci .` (220 errors: 198 format, 17 import order, 5 lint).

- [ ] **Step 1:** Run `pnpm exec biome check --write .` (safe fixes only).
- [ ] **Step 2:** Fix the remaining lint errors without changing behavior:
  - `apps/docs/public/favicon.svg`: add text to the `<title>`.
  - `packages/ui/src/components/input-group.tsx` and `label.tsx`: these are shadcn components, so add `biome-ignore` comments with a reason and leave the markup unchanged.
- [ ] **Step 3:** Verify: `pnpm exec biome ci .` exits 0, and `pnpm check-types && pnpm build` exits 0.
- [ ] **Step 4:** Commit `style: apply biome formatting and fix lint errors`.

### Task 2: commitlint

**Files:** Create: `commitlint.config.js`, `.husky/commit-msg`. Modify: `package.json`.

**Interfaces:** Produces: `pnpm exec commitlint`, used by Task 5.

- [ ] **Step 1:** Add `@commitlint/cli` and `@commitlint/config-conventional` to root dev dependencies. Config extends `@commitlint/config-conventional`.
- [ ] **Step 2:** `.husky/commit-msg` runs `pnpm exec commitlint --edit "$1"`.
- [ ] **Step 3:** Verify: `echo "bad message" | pnpm exec commitlint` fails; `echo "chore(main): release 0.1.0" | pnpm exec commitlint` passes.
- [ ] **Step 4:** Commit `build: add commitlint`.

### Task 3: knip

**Files:** Create: `knip.json`. Modify: `package.json`, and whatever knip reports.

**Interfaces:** Produces: script `"knip": "knip"`.

- [ ] **Step 1:** Add `knip` and the script; run `pnpm knip`.
- [ ] **Step 2:** For each finding, configure entry points first (shadcn `packages/ui` exports, Drizzle schema, Astro docs). Remove a dependency or file only when no reference exists. List every removal in the commit body.
- [ ] **Step 3:** Verify: `pnpm knip`, `pnpm check-types` and `pnpm build` exit 0.
- [ ] **Step 4:** Commit `build: add knip`.

### Task 4: syncpack

**Files:** Create: `.syncpackrc.json`. Modify: `package.json`, workspace manifests as reported.

**Interfaces:** Produces: script `"syncpack": "syncpack lint"`.

- [ ] **Step 1:** Add `syncpack` and the script. Check the v15 config format in Context7 (`/jamiemason/syncpack`) before writing it.
- [ ] **Step 2:** Configure it to accept `catalog:` and `workspace:*`. Move versions shared by two or more packages into the `pnpm-workspace.yaml` catalog when syncpack reports them.
- [ ] **Step 3:** Verify: `pnpm syncpack` exits 0, and `pnpm install` leaves no unexpected lockfile version changes.
- [ ] **Step 4:** Commit `build: add syncpack`.

### Task 5: CI workflow

**Files:** Create: `.github/workflows/ci.yml`, `.nvmrc` (`26`).

- [ ] **Step 1:** Triggers: `pull_request` (types `opened`, `synchronize`, `reopened`, `edited`) and `push` to `main`. Permissions: `contents: read`.
- [ ] **Step 2:** Job `checks`: checkout with `fetch-depth: 0`, pnpm setup, Node from `.nvmrc` with pnpm cache, `pnpm install --frozen-lockfile`, then `pnpm exec biome ci .`, `pnpm syncpack`, `pnpm knip`, `pnpm check-types`, `pnpm build`.
- [ ] **Step 3:** Give that job placeholder `env` values for the variables in `turbo.json` `globalEnv` that the app needs: `BETTER_AUTH_SECRET` (32+ characters), `BETTER_AUTH_URL`, `CORS_ORIGIN`, `DATABASE_URL`, `VITE_SERVER_URL`.
- [ ] **Step 4:** Job `commits` (pull requests only): `commitlint --from <base sha> --to <head sha>`, then pipe the PR title from an `env:` variable into commitlint.
- [ ] **Step 5:** Job `docker`: write placeholder `apps/web/.env` and `apps/server/.env` on the runner, then `docker compose build web server`.
- [ ] **Step 6:** Verify: run each job's commands locally; `docker compose build web server` needs local env files to exist. The workflow itself can only be proven once the repository is on GitHub; report it as unverified.
- [ ] **Step 7:** Commit `ci: add checks, commit lint and docker build workflow`.

### Task 6: release-please

**Files:** Create: `release-please-config.json`, `.release-please-manifest.json`, `.github/workflows/release-please.yml`. Modify: `package.json`, `biome.json`, `README.md`.

- [ ] **Step 1:** Add `"version": "0.0.0"` to the root `package.json`. Manifest: `{ ".": "0.0.0" }`.
- [ ] **Step 2:** Config: package `"."`, `release-type: node`, `include-component-in-tag: false`, `bump-minor-pre-major: true`.
- [ ] **Step 3:** Workflow on push to `main`, permissions `contents: write` and `pull-requests: write`, using `googleapis/release-please-action` with `token: ${{ secrets.RELEASE_PLEASE_TOKEN }}`. A first step fails with a clear message if the secret is empty.
- [ ] **Step 4:** Exclude `.release-please-manifest.json` and `CHANGELOG.md` in `biome.json` `files.includes`.
- [ ] **Step 5:** README: document the secret (token needs contents and pull requests write access), and that an independently versioned component later gets its own `packages` entry plus an `exclude-paths` entry on `"."`.
- [ ] **Step 6:** Verify: `pnpm exec biome ci .` and `pnpm knip` exit 0; the three JSON files parse. The release flow is unverified until pushed to GitHub.
- [ ] **Step 7:** Commit `ci: add release-please`.
