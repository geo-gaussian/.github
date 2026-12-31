# 🤝 Contributing

## 🚀 Getting Started

Follow [DEVELOPMENT.md](./DEVELOPMENT.md) to install dependencies, configure
the local hook and run checks. Use the issue and pull request templates for
your changes.

## 🧭 Making Changes

- Keep changes focused, preserve unrelated work and update relevant
  documentation when behaviour changes.
- Keep organisation defaults, policy automation and community health files in
  this repository. Shared tooling belongs in capability modules and project
  templates belong in `sdd-template`.
- Add focused tests for new or changed executable behaviour and relevant
  failure cases.
- Run applicable checks and report exactly what was verified.

## 📝 Style and Review

Use British English in project-authored prose and relevant emojis in Markdown
headings at levels 1–3. Follow the Bun formatter and `.editorconfig` settings.
Use `.yaml` for new project-authored YAML files.

Before submitting, run `bun run lint` and `bun run test`, and describe the
change and its impact in the pull request template.

## 🔐 Security

Keep secrets out of source, logs, examples and fixtures. Follow
[SECURITY.md](./SECURITY.md) for dependency practices and private reporting.
