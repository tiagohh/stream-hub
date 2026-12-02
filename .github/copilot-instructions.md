# Copilot instructions for StreamHub

Read `AGENTS.md` first and follow the pipeline in `.github/skills/streamhub-pipeline/SKILL.md`.

- GOLD RULE, no guessing (skill: `streamhub-no-guessing`): back every factual claim with a source you opened or a command you ran, and cite it (file:line, URL or commit). If you would have to guess, stop and ask the user before performing any action. Never write "I believe" or "probably"; write the fact or "unverified: <what would verify it>".
- Language: TypeScript (strict). UI: React. Desktop shell: Electron. Target: Windows 11.
- Run `npm run check` before saying work is done, and show the result.
- Write the failing test first. Mock network calls.
- Renderer code must not use Node APIs; go through the preload bridge. Validate IPC input in the main process.
- Never commit `.env`, tokens or certificates.
- Conventional Commits. Pull requests into `main`; never force-push.
- Keep explanations short and plain. Product decisions are the user's: ask, do not assume.
