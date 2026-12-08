# 🤖 Agent Guidance

This repository is a starting point for spec-driven development, not a finished
application. Follow [CONTRIBUTING.md](./CONTRIBUTING.md) and
[DEVELOPMENT.md](./DEVELOPMENT.md) as well as the instructions below. Do not
present proposed functionality or checks that have not run as completed.

## 🧭 Working Approach

- Inspect the relevant files and existing conventions before changing them.
  Keep changes focused and preserve unrelated work.
- For substantial feature work, start with `/speckit-specify`, review the
  specification, then use `/speckit-plan`, `/speckit-tasks`, and
  `/speckit-implement` as appropriate.
- Treat the project constitution as a template until its placeholders are
  replaced. Use `/speckit-constitution` to establish project principles.
- Keep Spec Kit-managed skills, scripts, templates, and workflows intact unless
  the task or the Spec Kit workflow calls for changing them. The task template,
  task skill, and implementation skill contain a project-specific testing
  adaptation; preserve it on updates.
- Do not invent application requirements, architecture, support, or test
  results. Update the relevant documentation when verified behaviour changes.

## 🧰 Implementation

- Use Node.js 24 or later and pnpm 12.21.0. Keep the lockfile in sync with
  dependency changes and do not override the disabled install scripts.
- Prefer existing tools and small, clear changes. Use strict TypeScript for
  TypeScript code, avoid `any`, and report failures rather than hiding them.
- Use POSIX shell and `#!/bin/sh` for project-owned shell scripts; existing
  Spec Kit-managed scripts are exempt.
- Keep executable code, configuration, and fixtures in standalone files in
  their respective languages. Pass dynamic values as arguments, environment
  variables, or supported configuration settings rather than embedding programs
  in shell commands, workflow blocks, other languages' strings, or agent
  terminal commands. Spec Kit-managed scripts are exempt; ask for approval
  before introducing another exception. Short documentation examples may
  illustrate a concept.
- Add focused tests for new or changed executable behaviour and relevant
  failure cases. Run the relevant checks and report failures or omissions.

## 📝 Documentation and Security

- Write project-authored prose in British English, using relevant emojis in
  Markdown headings at levels 1–3. Preserve external names, identifiers, and
  headings required by Spec Kit or other tools.
- Follow the repository's formatting settings and use `.yaml` for new
  project-authored YAML files. Preserve filenames required by managed assets.
- Never commit secrets or include them in logs, examples, or fixtures. Validate
  untrusted input and pass command arguments separately instead of
  interpolating them into shell commands.
- Follow [SECURITY.md](./SECURITY.md) for reporting and dependency guidance.
