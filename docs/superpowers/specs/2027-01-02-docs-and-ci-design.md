# Docs site, API contract and CI hardening

## Intent

Make drillbox as safe to work in as quilt.

## Design

- **Docs:** Starlight with real pages. The API reference is generated at build time by
  `starlight-openapi` from a spec written from the oRPC router.
- **API changes:** each PR gets a comment listing OpenAPI changes (oasdiff).
- **Checks from quilt:** dependency boundaries, license check, PR size and area labels, PR
  template, migration linting, OSV-Scanner, Scorecard, actions pinned by SHA.
- **Updates:** Renovate for versions; Dependabot for security alerts and fixes only.
- **`main`:** pull requests and passing checks required, no force pushes, squash merges only,
  merged branches deleted. The repository is public, which branch rules need.

## Non-goals

Tests and coverage (there are no tests yet).

## Approaches

- **Starlight with `starlight-openapi` (picked):** keeps the existing app.
- **Fumadocs, as quilt:** matches quilt, but replaces the docs app.

## Delivery

Three independent pull requests: docs with API changes, quilt checks, dependency updates.
