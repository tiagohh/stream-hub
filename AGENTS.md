# AGENTS.md

Guidance for any AI coding agent (GitHub Copilot in VS Code or CLI, Copilot cloud agent, Claude Code, others) working on StreamHub.

## What this is

Windows 11 desktop app (Electron + React + TypeScript) that schedules one daily live stream across YouTube, Twitch, Kick, X and Rumble from a single form. The user streams from OBS; the app only creates events, sets metadata and exposes stream keys. Product details: `README.md`. UI source of truth: `design/`.

## Start every session like this

1. `bash tools/sync-check.sh` (Windows: `tools\sync-check.bat`). It is read-only and says whether this copy is in sync with GitHub. Never assume. If it says STOP, ask the user. Then `git pull --ff-only` if it says behind (the user also commits from their own PC).
2. Read `docs/STATUS.md`, then follow `.github/skills/streamhub-pipeline/SKILL.md`.
3. Full orchestration playbook and role map: `docs/ai/ORCHESTRATION.md`.

## Commands

| Command         | Purpose                                                |
| --------------- | ------------------------------------------------------ |
| `npm ci`        | Install                                                |
| `npm run dev`   | Run the Electron app                                   |
| `npm run check` | Lint, format check, typecheck, tests. Must pass first. |
| `npm test`      | Unit tests (Vitest) for `core` and `app`               |
| `npm run build` | Production build                                       |

## Layout

- `packages/core`: platform logic, no UI, no Electron. Subpath exports (`@streamhub/core/template`, `/types`) are safe to import from the renderer; the root export pulls Node-only code.
- `packages/app/src/main`, `src/preload`: Electron main process and the IPC bridge.
- `packages/app/src/renderer`: React UI. It talks to the main process only through `window.streamhub`.
- `packages/app/src/renderer/src/pages/PostVideos.tsx`: the Post videos planner (no login or upload yet). Plans are stored in `uploads.json` in `userData`, separate from `config.json` (`docs/adr/0003-uploads-config-separation.md`); shared mapping and limits live in `packages/core/src/uploads.ts`.
- `docs/research/`: sourced platform research (upload APIs); `docs/specs/`: slice specs; `docs/adr/`: decisions.
- `design/`: HTML mockups and design system. `.github/skills`, `.github/agents`: role skills and agents.

## Rules

- **GOLD RULE: no guessing** (full text: `.github/skills/streamhub-no-guessing/SKILL.md`). Every factual claim (API behaviour, limits, versions, commands, file contents, test results) must come from a source you opened or a command you ran this session, and be cited (file:line, URL, commit). If you would have to guess, **stop and ask the user before performing any action**. Do not write "I believe" or "probably"; write the verified fact or "unverified: <what would verify it>". If a source is unreachable, say so.
- Tests first. Mock `fetch`; never call real platform APIs in tests.
- Security: context isolation on, no Node in the renderer, no secrets in git, tokens in `safeStorage`. Validate everything crossing IPC.
- Use Conventional Commits, short-lived branches, pull requests. Never force-push or rewrite history.
- Ask the user before product decisions, account or approval steps, and anything that costs money.
- Imported third-party skills are starting points; tailor them. See `THIRD_PARTY_SKILLS.md` and keep it accurate.
- Keep docs short and plain; update `docs/STATUS.md` at the end of every session.

## Known decisions

Electron (not Tauri, because of the background scheduler), Windows 11 only, the user's Twitch channel is an Affiliate, X access is TBD so X stays copy-paste for now.
