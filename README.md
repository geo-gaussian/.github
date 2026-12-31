# 🧭 geo-gaussian `.github`

Organisation defaults, shared policy and community health files for the
[geo-gaussian](https://github.com/geo-gaussian) organisation.

## 📦 Repository Contents

- `.github/ISSUE_TEMPLATE/` and `.github/pull_request_template.md` — default
  issue and pull request templates for repositories that do not define their
  own.
- `CONTRIBUTING.md` and `SECURITY.md` — default community health guidance.
- `MODULES.md` — shared conventions for capability modules.
- `policy.yaml` — source of truth for the organisation `mainline` ruleset and
  default repository settings.
- `scripts/org-policy/` — automation for applying and auditing `policy.yaml`.
- `.github/workflows/lint.yaml` — repository checks, including the shared
  Panini spelling workflow.
- `DEVELOPMENT.md` — local setup, checks, policy commands and maintenance.

The organisation does not store application templates or module
implementations here. Those live in the repositories that own them.

## 🧩 Related Repositories

- [sdd-template](https://github.com/geo-gaussian/sdd-template) — canonical Spec
  Driven Development starter, Spec Kit assets and project templates.
- [gutenberg](https://github.com/geo-gaussian/gutenberg) — document rendering
  and PDF generation.
- [panini](https://github.com/geo-gaussian/panini) — British English spelling
  and prose checks.

## ✅ Checks

Install Bun 1.5.0, then run:

```sh
bun install --frozen-lockfile
bun run lint
bun run test
```

The GitHub Actions workflow runs the same checks and the Panini reusable
spelling workflow.
