# 🤝 Contributing

## 🚀 Getting Started

Follow [DEVELOPMENT.md](./DEVELOPMENT.md) to install dependencies, configure
the local hook, and run checks. Review [AGENTS.md](./AGENTS.md) for the shared
working conventions used by coding assistants.

## 🧭 Making Changes

- Use the Spec Kit workflow for substantial feature work and review the
  specification and plan before implementation.
- Keep changes focused, preserve unrelated work, and update relevant
  documentation when behaviour changes.
- Add focused tests for new or changed executable behaviour and relevant
  failure cases. Run applicable checks and report what was not verified.
- Do not change managed Spec Kit assets unless the task or workflow requires it.

## 📝 Style and Review

Use British English in project-authored prose and relevant emojis in Markdown
headings at levels 1–3. Preserve headings required by Spec Kit or other tools.
Follow EditorConfig and Prettier, and retain published external names and
identifiers. Use `.yaml` for new project-authored YAML files while preserving
required managed filenames.

Before submitting, run `pnpm run lint` and any other checks applicable to the
change. Describe the change and its impact in the pull request template, with
the exact validation commands and results. Do not claim that unavailable test
or build scripts passed.

## 🔐 Security

Keep secrets out of source, logs, examples, and fixtures. Follow
[SECURITY.md](./SECURITY.md) for dependency practices and private reporting.
