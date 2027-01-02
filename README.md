# 🧭 geo-gaussian `.github`

Organisation defaults, shared policy and community health files for the
[geo-gaussian](https://github.com/geo-gaussian) organisation.

## 📦 Repository Contents

- `.github/ISSUE_TEMPLATE/` and `.github/pull_request_template.md` — default
  issue and pull request templates for repositories that do not define their
  own.
- `.github/actions/pull-request-description/` — shared composite action that
  validates pull request titles, sections and ticket references.
- `CONTRIBUTING.md` and `SECURITY.md` — default community health guidance.
- `MODULES.md` — shared conventions for capability modules.
- `QUALITY.md` — organisation-wide quality policy, including 100% coverage of
  owned behavioural code.
- `policy.yaml` — source of truth for the organisation `mainline` ruleset and
  default repository settings.
- `scripts/org-policy/` — automation for applying and auditing `policy.yaml`.
- `.github/workflows/lint.yaml` — repository checks, including the shared
  Panini spelling action.
- `DEVELOPMENT.md` — local setup, checks, policy commands and maintenance.

The organisation does not store application templates or module
implementations here. Those live in the repositories that own them.

## 🪝 Shared Git Hooks

The shared pre-commit dispatcher lives at `hooks/pre-commit` and runs each
installed check module CLI with `<module> <command> --root <repo>`, using the
command declared in `hooks/modules` and defaulting to `check`.

Clone this repository somewhere stable and configure Git once:

```sh
git config --global core.hooksPath /path/to/geo-gaussian/.github/hooks
```

Updates propagate by pulling this repository. A repository-local
`core.hooksPath` override takes precedence; remove it with
`git config --local --unset core.hooksPath` when switching to the shared hooks.
Set `GEO_GAUSSIAN_SKIP_HOOKS=1` to skip once, or `GEO_GAUSSIAN_HOOKS=1` to
opt a non-geo-gaussian repository in. See [DEVELOPMENT.md](./DEVELOPMENT.md)
for the full setup and module-list details.

## 🧩 Related Repositories

- [sdd-template](https://github.com/geo-gaussian/sdd-template) — canonical Spec
  Driven Development starter, Spec Kit assets and project templates.
- [gutenberg](https://github.com/geo-gaussian/gutenberg) — document rendering
  and PDF generation.
- [panini](https://github.com/geo-gaussian/panini) — spelling, orthography and
  language correctness.
- [bjarne](https://github.com/geo-gaussian/bjarne) — code quality, engineering
  practices and review.
- [joyce](https://github.com/geo-gaussian/joyce) — prose composition and
  document style.
- [tsutomu](https://github.com/geo-gaussian/tsutomu) — sensitive-information
  and security auditing.

## ✅ Checks

Install Bun 1.5.0, then run:

```sh
bun install --frozen-lockfile
bun run lint
bun run test
```

The GitHub Actions workflow runs the same checks and the Panini spelling
action.
