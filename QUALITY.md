# 🧪 Quality Policy

This document captures organisation-wide quality expectations for geo-gaussian
repositories.

## ✅ Testing and coverage

> No single owned line of behavioural code remains untested.

Every geo-gaussian repository enforces 100% line and statement coverage for its
owned behavioural code. Coverage is a guardrail rather than proof of
correctness: it forces every behavioural line and failure path to be exercised
and exposes untested or dead code, but tests must still assert behaviour rather
than merely execute lines.

- Coverage is measured per package or module, not only as a repository-wide
  aggregate, so a well-tested area cannot mask an untested one.
- Native test runners and repository CI enforce the threshold. Bjarne remains a
  static code-quality module; it teaches testability and coverage discipline
  through its skills but does not execute tests or own the coverage gate.
- Every repository exposes a local command and CI check that enforce the same
  policy; GitHub and Forgejo workflows use the same underlying implementation
  where both are maintained.
- Coverage below 100% fails the native test or CI command. Coverage uploads
  alone, such as Codecov reports without a threshold gate, do not satisfy the
  policy.
- Branch coverage should be enabled and required where the native tooling
  supports it reliably.
- Tests must assert behaviour, failure cases and state changes; executing lines
  without assertions does not satisfy this policy.

### 🧱 Owned code and exclusions

**Owned code** is project-authored behavioural source code maintained by the
repository. Generated code, vendored dependencies, third-party code, managed
assets and purely declarative or type-only files may be excluded only with a
reviewable reason.

- Keep exclusions explicit and narrow. Prefer generated-code markers and
  configuration over path allowlists where the tooling supports them.
- Do not hide behavioural code behind blanket entrypoint exclusions. Keep
  entrypoints thin and move behavioural orchestration behind testable seams
  instead.
- Every exclusion or exception must identify the affected code and rationale
  and be reviewable in the repository.
