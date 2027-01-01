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
- `tsutomu`: sensitive-information and security auditing, including secret
  detection, redaction, credential scanning and private-data policy.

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
however suits the tool; step-level composite actions live under
`actions/<action-name>/action.yml` and job-level reusable workflows live under
`.github/workflows/`.

## 🔌 Consumer Entry Points

Every module provides:

- **A step-level composite action (preferred):** `actions/<action-name>/action.yml`,
  referenced as `geo-gaussian/<module>/actions/<action-name>@<release-tag>`
  from a workflow step.
- **An optional job-level reusable workflow (compatibility):** `.github/workflows/<name>.yaml`,
  referenced with `uses:` at job level only when a dedicated job genuinely needs
  its own matrix, permissions, secrets or artefact handling. Do not publish a
  workflow that merely duplicates a composite action.
- **A local entry point:** a command or tool invocation that uses the same
  implementation with consistent exit codes and outputs.
- **A check CLI convention:** check modules expose `<module> <command> --root <repo>`
  with a documented command such as `panini check` or `bjarne review`, returning
  zero on success and a non-zero status on failure. The shared Git hook
  dispatcher reads each module's command from its modules list, defaulting to
  `check`.
- **A machine-readable manifest:** `module.yaml` at each release tag declares
  the module name, canonical actions, any optional workflow entry points and the
  local command name. Declarative consumer declarations and validation are
  documented in
  [sdd-template MODULE-CONSUMPTION.md](https://github.com/geo-gaussian/sdd-template/blob/main/maintainers/MODULE-CONSUMPTION.md).

Keep one implementation behind all entry points. The local path must not
require consumers to copy module scripts or configuration. Public modules must
interact correctly with both public and private consumer repositories; document
any permission, secret, or artefact-access constraints.

Default conventions should make a normal consumer work without configuration.
When a project needs something different, provide it through configuration or
invocation inputs instead of hard-coded repository names or copied files.

Generated files are not committed to consumer repositories by default.
Expose them as workflow artefacts, release assets, or similar outputs; allow
committed output only as an explicit opt-in.

### 🧩 Composite actions

Composite actions are the primary step-level interface. They live at
`actions/<action-name>/action.yml` in the owning module repository and are
referenced with the complete path and an exact immutable release tag:

```yaml
- uses: actions/checkout@v7
- uses: geo-gaussian/panini/actions/spell-check@v0.5.0
  with:
    root: .
```

Rules:

- Callers MUST check out the consumer repository before invoking an action.
  Composite actions run in the caller workspace and cannot assume a checkout
  has already happened.
- The action owns its module runtime and dependency setup. It locates its
  module implementation through `github.action_path` and installs pinned
  dependencies from the module release; it MUST NOT require the consumer to
  check out the module or install its tooling.
- Use kebab-case input and output names. Map inputs through environment
  variables or arguments and never interpolate untrusted values directly into
  shell commands. Document defaults, required inputs, outputs, checkout and
  working-directory expectations and failure behaviour in the module README
  and `action.yml`.
- Follow standalone program and automation-command rules: action steps use
  single command invocations or standalone scripts with no multiline embedded
  programs.
- Actions are read-only unless an input explicitly requests output. Expose
  generated files as artefacts or clearly documented outputs.
- Pin module references to exact release tags; never use branches or `main`.
- Every action has a local validation path in module tests or a validation
  command. It parses the action manifest, checks its inputs and steps, and
  exercises the command path with representative success and failure cases in
  module CI before release.

### 🔁 Reusable workflow compatibility

Reusable workflows remain supported as job-level compatibility entry points,
especially where a job needs its own matrix, permissions, secrets or artefact
handling. They share the same module CLI implementation as composite actions
and remain pinned to exact release tags.

When a module adds a composite action, its documentation records how a
consumer moves from the job-level workflow to a step-level action: check out
the repository, replace the job-level `uses:` with the action step and update
the module pin deliberately. Consumer rollout is tracked separately; new
step-level consumers should prefer the action.

## 🧑‍🏫 Agent Skills

Modules may publish professor-style agent skills that teach consumers how to
work in the module's domain. A module acts as a professor: it carries reusable
expertise that raises quality and consistency across consumer projects rather
than merely documenting how to call its checks. Module checks and actions
enforce deterministic rules and provide surveillance; skills guide and prevent
problems through good practice. A skill must reference the module's checks,
action, CLI or configuration where verification is possible rather than
duplicating their implementation.

### 🗂️ Source and installation layout

- Keep one canonical source in the owning module under
  `skills/<skill-name>/SKILL.md`, with optional supporting files in the same
  directory. Do not publish generated or copied skill trees.
- Use a globally unique lowercase kebab-case skill identity
  `<module>-<skill-name>`; it is the frontmatter `name` and the consumer
  directory name.
- Install consumer skills at `.agents/skills/<module>-<skill-name>/`, preserving
  `SKILL.md` and supporting files unchanged. `.agents/skills/` is the neutral
  location read by GitHub Copilot, OpenCode and other `SKILL.md`-compatible
  agents.
- Document published skills, source paths, installation layout and profile
  selection rules in the module README.
- Never rely on `.github` community-health inheritance to distribute skills and
  never require agents to fetch another repository at runtime.

### 🏷️ Metadata, provenance and versioning

Every published `SKILL.md` uses frontmatter with the standard `name` and
trigger-focused `description` fields plus module provenance:

```yaml
---
name: panini-british-english
description: Use when writing or reviewing British English prose in geo-gaussian repositories.
metadata:
  module: panini
  module-version: v0.4.0
  source: skills/british-english/SKILL.md
  profile: british-english
---
```

- `name` MUST match `<module>-<skill-name>` and the consumer directory name.
- `description` MUST begin with a clear trigger such as "Use when..." and state
  the domain and scope.
- `metadata.module` is the owning module name; `metadata.module-version` is the
  exact immutable release tag the skill was installed from, or `unreleased`
  for canonical source and staged migration copies before the owning repository
  has its first release; replace `unreleased` with the exact tag in the release
  change. `metadata.source` is the repository-relative source path.
- `metadata.profile` is optional and identifies a language, stack or style
  profile when skills are mutually exclusive. Profile variants are selected
  explicitly by the consumer.
- Skills are versioned and released with the owning module. A skill change is
  published in a module release with release-note and migration notes where
  selection or behaviour changes; installed provenance records the exact release.
- Installed skills are managed copies, not forks. Do not hand-edit them in
  consumers; propose changes upstream or record an explicit ejection.

### ✍️ Authoring and selection rules

- Keep `SKILL.md` concise and context-efficient: triggers, scope, decision
  rules, short examples, anti-patterns and boundary notes belong there;
  detailed background, policies and reference material belong in module
  documentation.
- Teach both good practice and the module's own configuration, CLI and action
  entry points. Name the relevant configuration files, local command and
  CLI/action entry point, and link to the module README for details rather than
  repeating them.
- State the boundary with other modules and cross-reference them instead of
  duplicating their guidance or checks.
- Keep language, stack and style variants as separate mutually exclusive
  profiles. A consumer installs at most one active profile per domain unless it
  explicitly declares bilingual or multilingual requirements and requests the
  corresponding set.
- Never include secrets, private data or consumer-specific vocabulary in a
  public module skill; project-specific exceptions belong in consumer
  configuration.
- Use short, syntax-highlighted examples and preserve external identifiers and
  commands exactly. Prefer imperative, testable guidance over general essays.

### 🔄 Installation, updates and drift

Installation, updates and drift checks are reviewable repository changes:

- A consumer installs a skill in a pull request by copying the canonical
  directory from the pinned module release into
  `.agents/skills/<module>-<skill-name>/` without edits and commits it with its
  provenance metadata. Do not self-update skills at agent runtime.
- A consumer update changes the module pin intentionally, replaces the
  installed skill directory from the new immutable tag and records the new
  `metadata.module-version` in the same reviewed change. The `sdd-template`
  `bun run sync:consumer` command automates this check while preserving local
  edits.
- Validation for consumer installations checks that the directory name matches
  `metadata.name`, required provenance fields are present,
  `metadata.module-version` matches the consumer's declared module pin, the
  installed files match the canonical module source at that tag and selected
  profiles do not conflict.
- Drift or local edits to an installed skill fail validation unless the consumer
  makes an explicit, reviewed ejection; fixes should be proposed to the owning
  module instead.
- Local update propagation for module pins, installed skills and managed
  template files is documented in
  [sdd-template UPDATE-PROPAGATION.md](https://github.com/geo-gaussian/sdd-template/blob/main/maintainers/UPDATE-PROPAGATION.md).
  Declarative module declarations, the `module.yaml` contract, workflow drift
  validation and local-command expectations are documented in
  [sdd-template MODULE-CONSUMPTION.md](https://github.com/geo-gaussian/sdd-template/blob/main/maintainers/MODULE-CONSUMPTION.md).
- Gutenberg skills remain deferred until a suitable teaching model is defined.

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
`@v1.2.3`; never use branches or `main`. Consumers may declare modules and exact
versions in `project.yaml`; declared versions drive pin and skill reconciliation
and are validated against each module's `module.yaml` at the tagged release.
Upgrading or rolling back a declared module is a deliberate edit to its
`project.yaml` version followed by the
[update-propagation workflow](https://github.com/geo-gaussian/sdd-template/blob/main/maintainers/UPDATE-PROPAGATION.md);
undeclared modules use the latest stable tag, with explicit `--module
<name>=<tag>` selection for pre-release tags or one-off rollbacks. Managed
configuration and local command expectations are described in
[MODULE-CONSUMPTION.md](https://github.com/geo-gaussian/sdd-template/blob/main/maintainers/MODULE-CONSUMPTION.md).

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
