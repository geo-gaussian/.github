# 🔐 Security Policy

## 🛡️ Development Practices

Do not commit credentials, private data, or sensitive configuration. Keep
examples and test fixtures free of real secrets, and avoid logging sensitive
values. Validate untrusted input and pass command arguments separately rather
than constructing shell commands from that input.

Install lifecycle scripts are disabled in the repository's package manager
configuration. Leave that protection enabled, review dependency changes, and
use the lockfile for reproducible CI installs. This reduces install-time risk;
it does not make executing or importing dependencies safe.

The lint workflow is a quality check, not a security audit. Security properties
and additional checks must be established and verified for each application
created from this template.

## 📣 Reporting a Vulnerability

Do not publish suspected vulnerabilities in an issue. Use private vulnerability
reporting in the repository's GitHub Security tab if it is enabled; otherwise
contact the maintainers through a private channel in the owner's profile.
