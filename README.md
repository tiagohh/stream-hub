# StreamHub

Desktop app for Windows 11 that sets up and schedules a daily live stream on **YouTube, Twitch, Kick, X and Rumble** from a single form. Fill in the title, description, thumbnail and category once; StreamHub creates or prepares the event on every platform and shows the stream keys. Streaming itself stays in OBS: the app never touches video.

> Status: early build. See [Roadmap](#roadmap).

## What it does

- **Daily template.** Title, description, thumbnail and category, with placeholders in the title (`{date}`, `{weekday}`, `{topic}`).
- **Per-day control.** Override any day's title or topic, or skip a day.
- **Calendar.** The status of every platform for every day: scheduled, waiting, applied, failed.
- **Tonight screen.** Countdown to the next stream, a go-live checklist and stream keys ready to copy into OBS.
- **Activity log.** When something fails it says what happened and how to fix it.
- **Background prep.** A few minutes before the start time (configurable) the app applies the metadata to each platform.

## Platform support

| Platform | What the app does                                                | Limits of the platform API                                                           |
| -------- | ---------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| YouTube  | Scheduled broadcast, reusable stream key, thumbnail              | Daily API quota                                                                      |
| Twitch   | Schedule segment, title and category applied before start        | No thumbnail or description through the API                                          |
| Kick     | Title and category applied before start                          | No scheduling API, so the app must be running at prep time                           |
| X        | Copy-paste text and key now; API scheduling if access is granted | Plan requirement unverified; X access is TBD                                         |
| Rumble   | Copy-paste text; saved server URL and key                        | No create/schedule endpoint found (unverified), see [docs/RUMBLE.md](docs/RUMBLE.md) |

## How it fits with OBS

StreamHub prepares the stream; OBS sends the video. The app never touches video, audio or OBS settings.

1. **Before the stream:** StreamHub creates or prepares the event on each platform (YouTube and Twitch scheduled, Kick applied at prep time, X and Rumble copy-paste) and shows each platform's stream key on the Tonight screen.
2. **In OBS:** paste each platform's server and key into OBS's stream settings. OBS has no Rumble entry in its built-in service list (checked), so use a Custom service there. Sending to several platforms at once from one OBS is an OBS-side setup (for example a multi-output plugin) and is outside this app; which plugin to use is not decided.
3. **Go live:** start streaming in OBS. Platforms that need a manual step (X, Rumble) show a "Needs you" item on the checklist.

Logins use OAuth 2.0 with PKCE (browser sign-in on a local loopback address). The app never sees a password.

## Tech

| Area      | Choice                                                                                                    |
| --------- | --------------------------------------------------------------------------------------------------------- |
| Shell     | Electron (reliable background scheduling, Node runtime)                                                   |
| UI        | React with a custom dark design system (see `design/`)                                                    |
| Language  | TypeScript, strict mode                                                                                   |
| Core      | `packages/core`: platform adapters, token refresh, template, runner                                       |
| Tests     | Vitest and Testing Library; platform APIs are always mocked                                               |
| Quality   | ESLint, Prettier, GitHub Actions CI, Dependabot                                                           |
| Secrets   | Windows DPAPI via Electron `safeStorage`, ciphertext in the app data folder (not built yet); never in git |
| Packaging | electron-builder (NSIS installer), code signing planned                                                   |

### Architecture

```
React UI (renderer, sandboxed)
   │  window.streamhub  (narrow preload bridge)
Electron main process: config, tray, scheduler, token storage
   │
@streamhub/core: runner → one adapter per platform → official APIs
```

The renderer has no Node access (context isolation and sandbox on). Everything crossing the bridge is validated in the main process. Each platform adapter implements the same small contract (`schedule`, `apply`), so adding a platform means adding one file and its tests.

## Roadmap

| #   | Milestone                                                                                 | State |
| --- | ----------------------------------------------------------------------------------------- | ----- |
| M0  | Core library, Electron shell, Template and Tonight screens                                | done  |
| M1  | YouTube login (PKCE), secure token storage, background scheduler with sleep/wake handling | next  |
| M2  | Twitch login and apply at prep time                                                       | todo  |
| M3  | Kick login and apply at prep time                                                         | todo  |
| M4  | Calendar, Accounts and Activity screens on real data                                      | todo  |
| M5  | X: copy-paste polish, API only if access is available                                     | todo  |
| M6  | Windows installer, signing, auto-update                                                   | todo  |

Not in v1: changing OBS settings, automatic streaming to X or Rumble.

## Quick start

Windows: double-click `install.bat`. It installs Node.js and Git if needed, installs the dependencies, creates `.env` and runs the checks. Linux: `bash install.sh`.

Manual setup (Node 22+):

| Command             | What it does                                 |
| ------------------- | -------------------------------------------- |
| `npm ci`            | Install dependencies                         |
| `npm run dev`       | Start the Electron app with hot reload       |
| `npm test`          | Unit tests for `core` and `app`              |
| `npm run typecheck` | TypeScript, strict mode                      |
| `npm run lint`      | ESLint                                       |
| `npm run format`    | Prettier                                     |
| `npm run check`     | Lint, format check, typecheck and tests (CI) |

Installed app: open **Accounts** and fill the developer app IDs and stream keys once; they are stored encrypted with Windows DPAPI (`docs/adr/0001-config-and-secrets.md`). Development: `.env` (copy `.env.example`; never commit it) can be imported from that screen.

## Windows installer (first build)

Every run of the **Windows build** workflow (Actions tab, Run workflow) produces `StreamHub Setup 0.1.0.exe` as the downloadable artifact `StreamHub-Setup-unsigned` (kept 14 days). It is **unsigned**, so Windows may warn before running it (SmartScreen behaviour is unverified). The run installs it silently, launches it for 15 seconds and uninstalls it; that proves it starts, not that it works end to end. Locally on Windows: `npm run package` (output in `packages/app/release/`). Building from Linux needs Wine and was not tried.

## Repository layout

```
packages/core   Platform logic. No UI, no Electron.
packages/app    Electron main + preload, React renderer, tests next to the code
design/         Clickable HTML mockups and the design system (open design/tonight.html)
docs/           Status, review notes
```

More: [`hey_dude.md`](hey_dude.md) (setup guide), [`docs/STATUS.md`](docs/STATUS.md), [`docs/REVIEW.md`](docs/REVIEW.md), [`THIRD_PARTY_SKILLS.md`](THIRD_PARTY_SKILLS.md).

## License

MIT. Third-party material is listed in `THIRD_PARTY_SKILLS.md`.
