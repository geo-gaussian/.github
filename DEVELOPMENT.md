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

| Command                 | Purpose                                                  |
| :---------------------- | :------------------------------------------------------- |
| `bun run lint`          | Check formatting, code and TypeScript types.             |
| `bun run lint:format`   | Check supported files with the Bun formatter.            |
| `bun run lint:code`     | Check TypeScript with the Bun built-in linter.           |
| `bun run lint:types`    | Type-check TypeScript files included by `tsconfig.json`. |
| `bun run format`        | Apply the Bun formatter to supported files.              |
| `bun run setup-hooks`   | Install the local pre-commit hook configuration.         |
| `bun run test`          | Run focused tests with Bun's test runner.                |
| `bun run test:coverage` | Run focused tests with coverage.                         |

Run `bun run lint` and `bun run test:coverage` before submitting changes; CI
enforces 100% line and function coverage for owned behavioural code. `bun run
test` runs the same suite without the coverage gate. The hook runs
`bun run lint`. CI runs both on pushes to `main` and version tags, pull
requests targeting `main`, manual dispatches, and reusable workflow calls, plus
the shared Panini spelling workflow.

## 🪝 Shared Git Hooks

The shared dispatcher at `hooks/pre-commit` runs installed check module CLIs
from the repository root. Clone this repository somewhere stable and configure
Git once:

```sh
git config --global core.hooksPath /path/to/geo-gaussian/.github/hooks
```

Updates propagate by pulling this repository. Module commands are listed in
`hooks/modules` as `<module> [command]` lines; the command defaults to `check`.
Override the list with whitespace-separated `GEO_GAUSSIAN_CHECK_MODULES` entries
such as `panini` or `bjarne:review`, or point to another list with
`GEO_GAUSSIAN_MODULES_FILE`. The dispatcher invokes each installed module as
`<module> <command> --root <repo>`. A module is skipped when its command is not
installed; set `GEO_GAUSSIAN_HOOKS_VERBOSE=1` to report skips.

The dispatcher runs only for repositories whose `origin` remote is under
`github.com/geo-gaussian/`. Set `GEO_GAUSSIAN_HOOKS=1` to opt in elsewhere and
`GEO_GAUSSIAN_SKIP_HOOKS=1` to skip a commit. Existing repository-local
`core.hooksPath` values such as `.githooks` override the global setting; use
`git config --local --unset core.hooksPath` to inherit the shared dispatcher.
Check modules are installed separately, for example by running `bun link` in
the Panini checkout.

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

## 🧩 Module and Template Boundaries

- `MODULES.md` defines the shared contract for capability modules such as
  Gutenberg and Panini.
- `sdd-template` holds the Spec Kit assets, project templates, starter
  guidance, update-propagation workflow and declarative module-consumption
  contract for derived repositories; do not duplicate them here.
- Keep this repository focused on organisation defaults, community health
  files and genuinely org-wide policy.

## 📝 Style

Follow [CONTRIBUTING.md](./CONTRIBUTING.md) for prose and review conventions.
The Bun formatter and EditorConfig define the formatting settings. Spelling
is checked in CI through the shared Panini workflow using the shared
organisation baseline. Preserve external identifiers and keep spelling
exceptions narrowly scoped in a project `cspell.config.yaml` if needed.
