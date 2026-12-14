# Security Policy

## Security Architecture

- Untrusted websites execute inside sandboxed Chromium `WebContentsView` partitions (`contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`).
- Application shell IPC uses Zod schema validation and explicit allowlisted channels.
- Optional AI provider API keys are encrypted at rest via Electron `safeStorage`.
- OPENVELOCITY never implements CAPTCHA bypass, paywall circumvention, or authentication evasion.

## Reporting a Vulnerability

Please open a private GitHub Security Advisory rather than filing a public issue for security-sensitive reports.
