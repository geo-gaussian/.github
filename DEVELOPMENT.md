# 🛠️ Development Guide

## 🧰 Setup

Install Git, Node.js 24 or later, and pnpm 12.21.0. From the repository root:

```sh
pnpm install --frozen-lockfile
pnpm run setup-hooks
```

The second command sets the local Git `core.hooksPath` to `.githooks`,
replacing any previously configured local hooks path. Run it once per clone.
The hook checks the working tree, not just staged files, and can be bypassed
with Git's `--no-verify`. CI provides a separate check.

Both pnpm and npm install lifecycle scripts are disabled in the repository
configuration. Do not override that protection; run project scripts
explicitly. Use pnpm to manage dependencies and commit the updated lockfile.

## ✅ Checks

| Command                  | Purpose                                                      |
| :----------------------- | :----------------------------------------------------------- |
| `pnpm run lint`          | Check formatting, spelling, and TypeScript types.            |
| `pnpm run lint:format`   | Check supported files with Prettier.                         |
| `pnpm run lint:spelling` | Check spelling using the repository's cspell configuration.  |
| `pnpm run lint:types`    | Type-check the TypeScript files included by `tsconfig.json`. |
| `pnpm run format`        | Apply Prettier to supported files.                           |
| `pnpm run setup-hooks`   | Install the local pre-commit hook configuration.             |

Run `pnpm run lint` before submitting changes. The hook runs the same command.
CI runs it on pushes to `main` and version tags, pull requests targeting
`main`, manual dispatches, and reusable workflow calls. A branch protection
rule or ruleset must separately require the `lint` check to block merges.

The existing `pnpm test` and `pnpm run test:coverage` scripts invoke Jest, but
there are currently no tests, so they fail. The existing `pnpm run build`
script refers to application entry points and a bundler that are not present.
Do not treat these scripts as passing checks or prerequisites until an
application adds and verifies the necessary files and dependencies.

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
Prettier and EditorConfig define the formatting settings. Cspell checks British
English and excludes the paths listed in its configuration. Preserve external
identifiers, and keep any necessary spelling exceptions narrowly scoped.
