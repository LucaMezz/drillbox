# Working in drillbox

## Tests

- Work test-first: write a failing test, watch it fail for the expected reason, then write the code.
- A bug fix starts with a test that reproduces the bug.
- Aim for about 80% unit, 15% integration and 5% end-to-end tests. Push each behaviour down to the
  cheapest level that can prove it.
  - Unit (`*.test.ts[x]`, beside the code): no network or database.
  - Integration (`*.integration.test.ts`): the server against a real Postgres.
  - End-to-end: a few critical user journeys in a browser.
- New code in a pull request needs 80% coverage, and overall coverage must not drop.
