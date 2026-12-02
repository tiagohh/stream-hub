# StreamHub

Desktop app for Windows 11 that sets up and schedules a daily live stream on **YouTube, Twitch, Kick, X and Rumble** from a single form. Fill in the title, description, thumbnail and category once; StreamHub creates or prepares the event on every platform and shows the stream keys. Streaming itself stays in OBS: the app never touches video.

> Status: early build, version 0.5.0 (scheduler engine; YouTube and Facebook uploader code added, not verified against real platforms, no UI test on Windows yet). See [Roadmap](#roadmap). X and Rumble live-stream support is out of scope for now. The Windows installer is unsigned; **[Download the latest release](https://github.com/tiagohh/stream-hub/releases/latest)** (installer and `SHA256SUMS`).

**Client? Start with [docs/CLIENT.md](docs/CLIENT.md):** install, SmartScreen, hash check, updating, where data lives, the self-check and how to report a problem safely. You only need the installer from the [latest release](https://github.com/tiagohh/stream-hub/releases/latest); `install.bat` and `start.bat` are for developers.

## What it does

- **Daily template.** Title, description, thumbnail and category, with placeholders in the title (`{date}`, `{weekday}`, `{topic}`).
- **Per-day control.** Override any day's title or topic, or skip a day.
- **Calendar.** The status of every platform for every day: scheduled, waiting, applied, failed.
- **Tonight screen.** Countdown to the next stream, a go-live checklist and stream keys ready to copy into OBS.
- **Activity log.** When something fails it says what happened and how to fix it.
- **Post videos.** Plan one already-edited video with one shared title, description, tags and time for YouTube (Video or Short), TikTok, Facebook, Instagram and X. See [Post videos](#post-videos).
- **Background prep.** A few minutes before the start time (configurable) the app applies the metadata to each platform.

## Post videos

A planner for one finished video. You pick the file, fill the shared fields once, choose the destinations and a time, and the screen shows the copy each platform would get, its schedule mode and what blocks it. Plans are saved on your PC.

**This is a planner. There is no platform login and no upload yet: that is shown as "Coming next" and nothing is sent to any platform.** The video path stays in the main process; the screen only gets an id, the name and the size.

| Platform  | Schedule mode (per the research in `docs/research/uploads-*.md`) |
| --------- | ---------------------------------------------------------------- |
| YouTube   | Native (`publishAt`, private until then)                         |
| Facebook  | Native for Reels                                                 |
| Instagram | App timer: the app must be running at the due time               |
| TikTok    | App timer (CEO decision 2026-12-02), not built                   |
| X         | App timer (CEO decision 2026-12-02), not built                   |

Platform limits are reported, not confirmed: where a limit is unverified the screen says so and does not block. Plans live in `uploads.json`, separate from `config.json` (the stream template); see `docs/adr/0003-uploads-config-separation.md`. Spec: `docs/specs/post-videos.md`.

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

| Area      | Choice                                                                                                      |
| --------- | ----------------------------------------------------------------------------------------------------------- |
| Shell     | Electron (reliable background scheduling, Node runtime)                                                     |
| UI        | React with a custom dark design system (see `design/`)                                                      |
| Language  | TypeScript, strict mode                                                                                     |
| Core      | `packages/core`: platform adapters, token refresh, template, runner                                         |
| Tests     | Vitest and Testing Library; platform APIs are always mocked                                                 |
| Quality   | ESLint, Prettier, GitHub Actions CI, Dependabot                                                             |
| Secrets   | Windows DPAPI via Electron `safeStorage`, ciphertext in `secrets.json` in the app data folder; never in git |
| Packaging | electron-builder (NSIS installer), code signing planned                                                     |

### Architecture

```
React UI (renderer, sandboxed)
   │  window.streamhub  (narrow preload bridge)
Electron main process: config, tray, scheduler, token storage
   │
@streamhub/core: runner → one adapter per platform → official APIs
```

The renderer has no Node access (context isolation and sandbox on, `webviewTag` off, tightened CSP, navigation and redirect guards). Everything crossing the bridge is validated in the main process and the sender is checked. Config files (`config.json`, `uploads.json`) are validated, written atomically and one at a time, and a corrupt file is renamed aside instead of overwritten; a stored secret that cannot be decrypted is reported as not saved. The Electron fuses are set in `packages/app/electron-builder.yml`. Each platform adapter implements the same small contract (`schedule`, `apply`), so adding a platform means adding one file and its tests.

## Roadmap

| #   | Milestone                                                                                 | State                     |
| --- | ----------------------------------------------------------------------------------------- | ------------------------- |
| M0  | Core library, Electron shell, Template and Tonight screens                                | done                      |
| M1  | YouTube login (PKCE), secure token storage, background scheduler with sleep/wake handling | next                      |
| M2  | Twitch login and apply at prep time                                                       | todo                      |
| M3  | Kick login and apply at prep time                                                         | todo                      |
| M4  | Calendar and Activity on real data (Accounts is a real setup screen already)              | todo                      |
| M5  | X: copy-paste polish, API only if access is available                                     | todo                      |
| M6  | Windows installer, signing, auto-update                                                   | doing                     |
| P1  | Post videos planner (v0.3.0)                                                              | released (v0.3.0)         |
| P1b | Unattended scheduler: job store, start with Windows, sleep guard, status view (v0.4.0)    | built; see Latest release |
| P2  | Post videos: platform login and real upload                                               | next release              |

Not in v1: changing OBS settings, automatic streaming to X or Rumble. X and Rumble live-stream support is out of scope for now. Details: `docs/STATUS.md`.

## Quick start

**Clients:** download and run the installer from the [latest release](https://github.com/tiagohh/stream-hub/releases/latest); you do not need `install.bat`, `start.bat`, Node.js or Git.

**Developers only:** `install.bat`, `start.bat` and `install.sh` set up and start a source checkout. Windows: double-click `install.bat`. It installs Node.js and Git if needed, installs the dependencies, creates `.env` and runs the checks. Linux: `bash install.sh`.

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

Testing and release gates: see [Testing](#testing).

Installed app: open **Accounts** and fill the developer app IDs and stream keys once; they are stored encrypted with Windows DPAPI (`docs/adr/0001-config-and-secrets.md`). Development: `.env` (copy `.env.example`; never commit it) can be imported from that screen.

## Testing

Layers, the release gates G1 to G10, how to run them and the manual Windows 11 checklist are in [docs/TESTING.md](docs/TESTING.md). Short version for developers:

| Command                 | What it does                                                                                            |
| ----------------------- | ------------------------------------------------------------------------------------------------------- |
| `run-tests.bat`         | Windows double-click: lint, format check, typecheck, tests, build; output in `test-results.txt`         |
| `run-release-check.bat` | Windows double-click: the release gates without a clean-tree requirement; G6 is skipped off CI          |
| `npm run release:check` | The release gates (`tools/release-check.mjs`); a release is never tagged with a gate skipped or failing |
| `npm run test:recovery` | Recovery tests only                                                                                     |
| `npm run test:upgrade`  | Reads data files written by 0.4.0                                                                       |

The `.bat` files have not been run on Windows yet (unverified).

## Windows installer (first build)

**[Latest release](https://github.com/tiagohh/stream-hub/releases/latest)** (installer and `SHA256SUMS`). The installer is unsigned. Every run of the **Windows build** workflow (Actions tab, Run workflow) produces `StreamHub Setup <version>.exe` as the downloadable artifact `StreamHub-Setup-unsigned` (kept 14 days). It is **unsigned**, so Windows may warn before running it (SmartScreen behaviour is unverified). The run installs it silently, then runs the release gates including the packaged smoke test and `--selftest` (`tools/smoke-installed.ps1`, unverified until a CI run of it passes) and uninstalls; that proves it starts, not that it works end to end. Locally on Windows: `npm run package` (output in `packages/app/release/`). Building from Linux needs Wine and was not tried.

## Repository layout

```
packages/core   Platform logic. No UI, no Electron.
packages/app    Electron main + preload, React renderer, tests next to the code
design/         Clickable HTML mockups and the design system (open design/tonight.html)
docs/           Status, review notes, specs, ADRs, platform research
```

More: [`docs/CLIENT.md`](docs/CLIENT.md) (for clients), [`docs/TESTING.md`](docs/TESTING.md) (tests and release gates), [`docs/GUIDE.md`](docs/GUIDE.md) (app guide: every screen, what is real and what is sample data), [`docs/TUTORIAL.md`](docs/TUTORIAL.md) (step-by-step walkthroughs), [`hey_dude.md`](hey_dude.md) (setup guide), [`docs/STATUS.md`](docs/STATUS.md), [`docs/REVIEW.md`](docs/REVIEW.md), [`THIRD_PARTY_SKILLS.md`](THIRD_PARTY_SKILLS.md).

## License

MIT. Third-party material is listed in `THIRD_PARTY_SKILLS.md`.
