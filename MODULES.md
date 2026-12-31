# 🧩 Module Conventions

This document defines the shared contract for geo-gaussian capability modules. A
capability module is a standalone public repository that packages shared tooling
so consumer repositories do not copy scripts, configuration, or dependency
trees. [`gutenberg`](https://github.com/geo-gaussian/gutenberg) and
[`panini`](https://github.com/geo-gaussian/panini) are the first modules.

## 🎯 Principles

- Maintain shared behaviour in one place. Consumer repositories declare what
  they need and keep only project-specific content.
- Modules own their callable entry points. Organisation defaults belong in
  `.github`; tool implementations and their interfaces belong in modules.
- Prefer configuration and explicit override points to forks or copied files.
- Keep consumer repositories clean: no copied module code, generated outputs,
  or duplicated tool configuration.

## 🧭 Responsibility Boundaries

Capability modules own distinct domains. A module must not duplicate or compete
with another module's checks or skills; where domains overlap, it cross-references
the owning module and keeps its own rules focused.

Current module boundaries are:

- `panini`: spelling, orthography and language correctness.
- `gutenberg`: document rendering and PDF generation.
- `bjarne`: code quality, engineering practices and review.
- `joyce`: prose composition and document style, including headings, tables of
  contents, diagrams, mathematics, pseudocode and code-block presentation.
- Sensitive-information and security auditing is a separate capability, not
  part of Panini, Gutenberg, Bjarne or Joyce.

These boundaries apply to both deterministic checks and agent skills. Record a
new domain in the module scope before implementation.

## 🗂️ Repository Shape

A module repository must contain:

- a `README.md` documenting purpose, consumer entry points, defaults,
  configuration and override options, version pinning, and a link to this
  document;
- a licence file consistent with the organisation's BSD 3-Clause licence;
- the implementation, assets, dependencies, and focused tests or smoke fixtures
  needed to verify it;
- repository-owned checks that run in the module before a release, including
  failure cases for changed behaviour.

Module repositories are public by default so both public and private consumers
can use them. Do not place secrets, private data, or consumer-specific
configuration in a public module. Implementation and fixtures may be organised
however suits the tool; callable GitHub Actions entry points live under
`.github/workflows/` or in a documented `action.yml`.

## 🔌 Consumer Entry Points

Every module provides:

- **A CI entry point**: a reusable workflow or composite action that consumers
  reference in a workflow job.
- **A local entry point**: a command or tool invocation that uses the same
  implementation with consistent exit codes and outputs.
- **A check CLI convention**: check modules expose `<module> check --root <repo>`,
  returning zero on success and a non-zero status on failure. The shared Git
  hook dispatcher calls this form for each installed check module.

Keep one implementation behind both entry points. The local path must not
require consumers to copy module scripts or configuration. Public modules must
interact correctly with both public and private consumer repositories; document
any permission, secret, or artefact-access constraints.

Default conventions should make a normal consumer work without configuration.
When a project needs something different, provide it through configuration or
invocation inputs instead of hard-coded repository names or copied files.

Generated files are not committed to consumer repositories by default.
Expose them as workflow artefacts, release assets, or similar outputs; allow
committed output only as an explicit opt-in.

## 🧑‍🏫 Agent Skills

Modules may publish professor-style agent skills that teach consumers how to
work in the module's domain. Skills provide guidance and prevention; module
checks and actions provide enforcement and surveillance. A skill must reference
the module's checks where verification is possible rather than duplicating
their implementation.

- Keep one canonical source in the owning module and publish it with the module
  release.
- Install consumer skills under `.agents/skills/<module>-<skill>/SKILL.md`, the
  neutral location read by GitHub Copilot, OpenCode and other `SKILL.md`
  compatible agents.
- Give each skill a precise `name` and trigger-focused `description`. State its
  scope, decision rules, concise examples, anti-patterns and boundaries with
  other modules.
- Keep skills concise and context-efficient. Put only actionable guidance in
  `SKILL.md`; keep detailed background in the module documentation.
- Treat language or style variants as mutually exclusive profiles unless a
  consumer explicitly declares bilingual or multilingual requirements. A project
  must select the active profiles rather than loading conflicting skills by
  default.
- Record provenance and the module release version in installed skills and
  manage updates through the module consumption and update-propagation process
  rather than manual unversioned copies.
- Do not rely on `.github` community-health inheritance to distribute skills and
  do not require agents to fetch another repository at runtime.

## 🎛️ Configuration and Overrides

Configuration precedence is:

1. module defaults shipped with the pinned release;
2. repository configuration committed alongside the consumer project;
3. invocation inputs such as workflow inputs or local CLI flags.

Repository configuration contains only deviations from the defaults and data
that belongs to the project, such as project-specific terms or assets. Module
defaults contain shared organisation settings and vocabulary, never
project-specific entries.

Overrides must be declarative and reviewable. Never work around a default by
copying or editing module-owned files into a consumer repository. Add a
reusable override or extension point to the module when a legitimate need
recurs. If a consumer must fork or vendor a module, treat that as an explicit
ejection from module updates and record the decision.

Each module documents its configuration format and filenames. The precedence
above and the separation between shared defaults and project data are common
to every module.

## 🏷️ Versioning and Releases

Modules use Semantic Versioning with tags in the form `vMAJOR.MINOR.PATCH`
(pre-release suffixes may be used during pilots). Published tags and releases
are immutable: never move or delete a released tag. Breaking changes increment
the major version, or the minor version while a module is still at `0.y.z`,
and must be called out explicitly in the release notes.

Publish release notes for every tag covering changes, migration steps for
breaking changes, and any new overrides. A module is released only after its
own checks pass.

Consumers pin an exact release tag in workflow references, for example
`@v1.2.3`; never use branches or `main`. Upgrading a module is a deliberate
change in a consumer pull request. The process for proposing those updates will
be covered separately by the update-propagation work.

## 🧭 Organisation Integration

- `.github` holds the organisation profile, community health files, and
  genuinely org-wide policy. It may expose a thin reusable workflow where it
  adds policy, combines several checks, or provides a stable organisation
  entry point. Such a wrapper calls module entry points at pinned tags and
  contains no copied implementation or forwarding-only wrapper.
- Consumer repositories call module entry points directly unless an
  organisation wrapper adds real value. They keep the caller workflow minimal
  and commit only project-specific configuration.
- `sdd-template` seeds conventions and consumer glue, not copies of module
  implementations.

## 🎫 Tracking

Organisation process and cross-repository work is tracked in
[`sdd-template`](https://github.com/geo-gaussian/sdd-template) under the `SDD`
ticket namespace and the [SDD Process project](https://github.com/orgs/geo-gaussian/projects/2).
Capability modules may maintain their own backlog with a distinct ticket key
and project board, such as `GUT` for Gutenberg or `PAN` for Panini. Do not
reuse the `SDD` key for module work, and document the chosen key with the
module's project or README.
