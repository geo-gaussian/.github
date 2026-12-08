# 🏗️ Template Architecture

## 🎯 Purpose

This repository provides a starting point for spec-driven development. It does
not yet define an application architecture; projects created from it should
replace this description with their own components and design decisions.

## 🧩 Repository Structure

- `.specify/` holds the Spec Kit configuration, templates, scripts, and
  workflow. Its constitution currently contains example placeholders.
- `.github/skills/` provides Spec Kit skills; `.github/workflows/` contains
  the repository's lint workflow.
- `.githooks/` and `scripts/install-hooks.mts` provide an opt-in local
  pre-commit check.
- Root configuration files define formatting, spelling, TypeScript, and
  package manager settings.

See [DEVELOPMENT.md](./DEVELOPMENT.md) for setup, check coverage, and the
current limitations of the test and build scripts.
