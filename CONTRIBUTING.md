# Contributing to OPENVELOCITY

Thank you for helping build OPENVELOCITY!

## Development Setup

1. Install Node.js >= 22.12.0.
2. Run `npm install`.
3. Run `npm run dev` to launch the Electron browser locally.

## Quality Standards

- Run `npm run typecheck`, `npm run lint`, and `npm test` before submitting a pull request.
- Never place privileged Node.js or Electron APIs into untrusted website preloads or renderers.
- Never commit API keys, cookies, user databases, or personal credentials.
- All UI components must consume CSS design tokens from `src/renderer/themes/`—never hardcode theme colors.
