# PR Quality Rubric

Evaluate the pull request against the following dimensions. For each, return a
finding only when the issue is **worth the author's time**. There is no target
number; zero findings is a good answer.

## Correctness
- Does the change do what the PR description claims?
- Are edge cases (empty input, nulls, concurrency) handled?

## Security
- Any secrets, tokens, or credentials in the diff?
- Untrusted input reaching a sink (SQL, shell, fetch)?

## Tests
- Does a changed test hide a bug: a weakened assertion, a skipped test, a test that
  passes without the feature?

## Scope
- Does production behaviour change in a way the description does not mention?
  Docs, specs, tests, lint fixes and tooling are never scope findings.