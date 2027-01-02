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

## 🧾 Pull Request Quality Gate

Every pull request uses the shared
`geo-gaussian/.github/actions/pull-request-description@v1.0.1` composite
action after checkout so `project.yaml` is available:

```yaml
- uses: geo-gaussian/.github/actions/pull-request-description@v1.0.1
  with:
    title: ${{ github.event.pull_request.title }}
    body: ${{ github.event.pull_request.body }}
    author: ${{ github.event.pull_request.user.login }}
    is-draft: ${{ github.event.pull_request.draft }}
    action: ${{ github.event.action }}
```

The gate enforces:

- A title beginning with `<TICKET-KEY>-<NNN>: <phrase>`. The key may belong to
  this repository or another repository for cross-repository work.
- A body reference using `Closes`, `Fixes`, `Resolves`, `Refs`, `References` or
  `Part of` that matches the title ticket. Use `owner/repo#N`, an issue or pull
  request URL, or the matching `<KEY>-<NNN>` identifier for another repository;
  shorthand `#N` is accepted only for the repository's own key or when no valid
  project key exists.
- Exactly one `Task: TNNN` or `Task: none (<reason>)` line and one
  `Requirements:` line listing FR/US/OD/SC identifiers or `none`.
- A non-empty `## 📝 Summary` within 600 characters and at most three bullets.
- A `## 🧪 Testing` section containing only tick boxes; at least one item and
  every box ticked even while the pull request is a draft.
- Either a non-empty `## 🖼️ Captured evidence` section or an explicit
  `Captured evidence: none (<reason>)` line. Screenshots, images, videos, logs,
  artefact links and other attachments are encouraged where useful.
- Optional `## 📋 Impact and Documentation` (recommended, but non-empty when
  present) and `## 🔗 References` (non-empty when present) sections.
- Draft creation: pull requests must be opened as drafts and marked ready only
  after checks and audit pass.

Dependabot pull requests are exempt.
