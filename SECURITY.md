# 🔐 Security Policy

## 🛡️ Organisation Practices

Do not commit credentials, private data or sensitive configuration. Keep
examples and test fixtures free of real secrets, and avoid logging sensitive
values. Validate untrusted input and pass command arguments separately rather
than constructing shell commands from that input.

Install lifecycle scripts are disabled by `trustedDependencies: []` in
`package.json` and `install.ignoreScripts` in `bunfig.toml`. Leave that
protection enabled, review dependency changes and use `bun.lock` for
reproducible CI installs. This reduces install-time risk; it does not make
executing or importing dependencies safe.

Repository checks and the organisation policy are quality and consistency
controls, not a security audit. Each project remains responsible for its own
threat model and security verification.

## 📣 Reporting a Vulnerability

Do not publish suspected vulnerabilities in an issue. Use private
vulnerability reporting in the repository's GitHub Security tab if it is
enabled; otherwise contact the maintainers through a private channel in the
owner's profile.
