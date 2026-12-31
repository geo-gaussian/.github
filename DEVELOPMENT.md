# 🛠️ Development Guide

## 🧰 Setup

Install Git and Bun 1.5.0. From the repository root:

```sh
bun install --frozen-lockfile
bun run setup-hooks
```

The second command sets the local Git `core.hooksPath` to `.githooks`,
replacing any previously configured local hooks path. Run it once per clone.
The hook checks the working tree, not just staged files, and can be bypassed
with Git's `--no-verify`. CI provides a separate check.

Dependency lifecycle scripts are disabled by `trustedDependencies: []` in
`package.json` and `install.ignoreScripts` in `bunfig.toml`. Do not override
that protection; run project scripts explicitly. Use Bun to manage dependencies
and commit the updated `bun.lock`.

## ✅ Checks

| Command                 | Purpose                                                       |
| :---------------------- | :------------------------------------------------------------ |
| `bun run lint`          | Check formatting, code, spelling, and TypeScript types.       |
| `bun run lint:format`   | Check supported files with the Bun formatter.                 |
| `bun run lint:code`     | Check JavaScript and TypeScript with the Bun built-in linter. |
| `bun run lint:spelling` | Check spelling using the repository's cspell configuration.   |
| `bun run lint:types`    | Type-check TypeScript files included by `tsconfig.json`.      |
| `bun run format`        | Apply the Bun formatter to supported files.                   |
| `bun run setup-hooks`   | Install the local pre-commit hook configuration.              |
| `bun run test`          | Run focused tests with Bun's test runner.                     |

Run `bun run lint` and `bun run test` before submitting changes. The hook runs
`bun run lint`. CI runs both on pushes to `main` and version tags, pull
requests targeting `main`, manual dispatches, and reusable workflow calls. A
branch protection rule or ruleset must separately require the `lint` check to
block merges.

`bun run test:coverage` adds coverage to the tests. The existing `bun run build`
command refers to application entry points and a bundler that are not present.
Do not treat that command as a passing check or prerequisite until an
application adds and verifies the necessary files and dependencies.

## 🗂️ Organisation Policy

`policy.yaml` is the source of truth for the organisation-wide `mainline`
ruleset and default repository settings. Its keys and CLI flags use kebab-case;
the scripts translate them to GitHub API names. Edit the values and reapply
them to change defaults. Repository defaults also select the pull request title
and body as the default squash commit title and message, enable Projects,
Pages and Discussions, and disable wikis. Pages is enabled or disabled through
the GitHub Pages API using workflow builds. For example, set
`required-signatures: true` and run `bun run policy:ruleset-apply` to require
signed commits later; raising `required-approving-review-count` above zero
requires another approver.

These commands call the authenticated `gh` CLI and need repository
administration permissions. Creating or updating organisation rulesets needs
the `admin:org` scope (`gh auth refresh -h github.com -s admin:org`).

- `bun run policy:ruleset-apply [--dry-run] [--required-approving-review-count <count>] [--required-signatures <true|false>]`
  creates or updates the `mainline` ruleset.
- `bun run policy:repo-audit` reports drift across non-archived organisation
  repositories and exits non-zero when drift is found.
- `bun run policy:repo-defaults` applies the defaults to existing non-archived
  organisation repositories with `repo audit --fix`.
- `bun scripts/org-policy.ts repo configure <repository> [--dry-run]`
  configures one repository, using either its name or `owner/name`.
- `bun scripts/org-policy.ts repo create <name> --visibility <public|private> [--description <text>] [--dry-run]`
  creates a repository and applies the defaults immediately.
- Every command accepts `--policy <path>` to use another policy file.

## 🧭 Spec-Driven Work

For substantial features, create a specification with `/speckit-specify`,
review it, and proceed through `/speckit-plan`, `/speckit-tasks`, and
`/speckit-implement`. The bundled workflow also has review gates for the
specification and plan. Use `/speckit-constitution` to replace the example
constitution with principles for the project using this template.

The `.specify` directory contains the Spec Kit integration, templates,
scripts, and workflow; `.github/skills` contains the corresponding skills.
The managed scripts, templates, Spec Kit workflow, and skills are excluded
from formatting and spelling checks as configured. Preserve required managed
filenames, including `workflow.yml`.
Feature specifications normally live under `specs/` once created.

The managed task template, `/speckit-tasks`, and `/speckit-implement` have a
local testing adaptation: they call for focused tests for new or changed
executable behaviour and relevant failure cases, without requiring tests for
documentation-only changes or mandating test-first development unless the
constitution or user requires it. Check and reapply this adaptation when
updating Spec Kit assets.

## 📝 Style

Follow [CONTRIBUTING.md](./CONTRIBUTING.md) for prose and review conventions.
The Bun formatter and EditorConfig define the formatting settings. Cspell
checks British English and excludes the paths listed in its configuration.
Preserve external identifiers, and keep any necessary spelling exceptions
narrowly scoped.
