# Testing and coverage

## Design

- **Levels:** about 80% unit, 15% integration, 5% end-to-end, as _Software Engineering at Google_
  suggests. A guide, not enforced by count.
- **Unit:** Vitest. **Integration:** the server against a real Postgres. **End-to-end:** Playwright
  journeys for sign up, sign in and out, and the logged-out redirect.
- **Coverage:** Codecov. New code needs 80%, overall coverage must not drop. shadcn components are
  excluded.
- **Test-first:** recorded in `AGENTS.md` and the pull request checklist. CI cannot check it.
- **Releases:** release pull requests are drafts, so they are not merged by accident.

## Delivery

Separate pull requests for unit tests with coverage, integration tests, and end-to-end tests.
