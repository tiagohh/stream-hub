# StreamHub

Open-source desktop app to schedule and set up daily live streams on YouTube, Twitch, Kick and X from one form (title, description, thumbnail, category). You stream from OBS; StreamHub handles the scheduling and metadata.

Status: early build. The Electron + React shell, the Template and Tonight screens and the core scheduling logic work; platform logins, the background scheduler and the other screens' data are not connected yet. UI designs live in `design/` (open `design/tonight.html`).

| Platform | Approach                                                      |
| -------- | ------------------------------------------------------------- |
| YouTube  | Native scheduled broadcast, reusable stream key, thumbnail    |
| Twitch   | Weekly schedule segments, title/category applied before start |
| Kick     | Title/category applied before start (no scheduling API)       |
| X        | Manual assist now; Livestream API needs an Enterprise plan    |

Developer app IDs go in `.env` (never committed). Login tokens will go in the Windows credential store (`safeStorage`); see `docs/REVIEW.md`.

## For AI agents and contributors

- [`hey_dude.md`](hey_dude.md): beginner guide, install, VS Code, copy-paste AI commands
- `install.bat` (Windows) or `install.sh` (Linux): one-click setup
- [`docs/REVIEW.md`](docs/REVIEW.md): latest project review and open items
- [`AGENTS.md`](AGENTS.md): quick orientation and rules
- [`docs/ai/ORCHESTRATION.md`](docs/ai/ORCHESTRATION.md): playbook, role map, VS Code workflow
- [`docs/STATUS.md`](docs/STATUS.md): current status and next steps
- [`THIRD_PARTY_SKILLS.md`](THIRD_PARTY_SKILLS.md): imported skills and licenses

## Development

Requires Node 22+.

| Command             | What it does                                 |
| ------------------- | -------------------------------------------- |
| `npm ci`            | Install dependencies                         |
| `npm run dev`       | Start the Electron app with hot reload       |
| `npm test`          | Unit tests for `core` and `app` (Vitest)     |
| `npm run typecheck` | TypeScript, strict mode                      |
| `npm run lint`      | ESLint (typescript-eslint, react-hooks)      |
| `npm run format`    | Prettier                                     |
| `npm run check`     | Lint, format check, typecheck and tests (CI) |

Layout: `packages/core` is the platform logic (no UI, no Electron). `packages/app` is the Electron shell (`src/main`, `src/preload`) and the React UI (`src/renderer`). Tests sit next to the code they cover. The renderer only talks to the main process through the preload bridge, with context isolation on and no Node access.
