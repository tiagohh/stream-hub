# Copilot instructions for StreamHub

Read `AGENTS.md` first and follow the pipeline in `.github/skills/streamhub-pipeline/SKILL.md`.

- Language: TypeScript (strict). UI: React. Desktop shell: Electron. Target: Windows 11.
- Run `npm run check` before saying work is done, and show the result.
- Write the failing test first. Mock network calls.
- Renderer code must not use Node APIs; go through the preload bridge. Validate IPC input in the main process.
- Never commit `.env`, tokens or certificates.
- Conventional Commits. Pull requests into `main`; never force-push.
- Keep explanations short and plain. Ask before guessing on product decisions.
