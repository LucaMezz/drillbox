# Repo tooling, CI and releases

## Intent

Keep `main` clean and releasable from the start: automatic releases, and checks on commit
messages, unused code and dependency versions, all enforced in CI.

## Current state

- No GitHub remote, so no workflow runs until the repository is pushed to GitHub.
- No tests, so CI has no test step.
- `biome ci .` reports 220 errors, mostly formatting and import order.
- Husky runs `lint-staged` before commit.

## Design

- **Releases:** release-please in manifest mode, with one version and one changelog for the
  whole repository. A push to `main` updates the release PR; merging it tags the version.
- **Future components:** MCP servers and similar may later get their own version. Each is
  then added as its own release-please package and excluded from the root package. Nothing
  is set up for this now.
- **Commit messages:** Conventional Commits, checked by commitlint in a `commit-msg` hook
  and in CI, for both commits and PR titles.
- **Unused code:** knip, failing on unused files, exports and dependencies.
- **Dependency versions:** syncpack, failing on mismatched versions. It must accept the
  pnpm `catalog:` and `workspace:*` protocols.
- **CI:** on pull requests and pushes to `main`: Biome, syncpack, knip, commitlint, type
  check, build, and the server and web Docker image builds.
- **Existing lint errors:** fixed first, in their own commit, including the few that need
  real code changes. Behavior stays the same.
- **Token:** release-please uses a personal access token from a repository secret, because
  PRs opened with the default `GITHUB_TOKEN` do not trigger CI. The user adds the secret.

## Repositories

A private GitHub repository is the only git remote (`origin`). A private Forgejo repository on
`git.mezzalab.dev` is a pull mirror of it, so it needs no local remote. The mirror needs a
read-only GitHub token, which the user supplies.

## Non-goals

Publishing packages or images, deployment, adding tests.

## Approaches

- **One repository version (picked):** one release PR and changelog; fits internal packages
  that ship together.
- **A version per app and package:** independent releases, but more release PRs and
  changelogs for no current benefit.

## Delivery

Three self-contained changes, in order: lint fixes; commitlint, knip and syncpack; CI and
release-please.

## Left to the builder

Tool versions, config file layout, job structure, and how the Node version is pinned.
