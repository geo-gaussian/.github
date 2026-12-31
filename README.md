# 🧭 SDD Template

Template for Spec Driven Development (SDD).

## 📄 Document rendering

Document rendering and PDF generation are provided by the
[Gutenberg](https://github.com/geo-gaussian/gutenberg) module.

## 🛠️ Development checks

Install Bun 1.5.0, then run:

```sh
bun install --frozen-lockfile
bun run setup-hooks
```

Run the setup command once per clone. It sets Git's local `core.hooksPath` to
`.githooks`, replacing any existing local hooks path. The pre-commit hook runs
`bun run lint` against the working tree, checking formatting, spelling, code
linting, and types. Run the same command manually to check without committing.

GitHub Actions also runs these checks on pushes to `main` and version tags, and
on pull requests targeting `main`. To require them before merging, configure
branch protection or a ruleset to require the `lint` status check.

See [CONTRIBUTING.md](./CONTRIBUTING.md) for contribution guidelines,
[DEVELOPMENT.md](./DEVELOPMENT.md) for setup and current check limitations,
and [AGENTS.md](./AGENTS.md) for coding assistant guidance.
