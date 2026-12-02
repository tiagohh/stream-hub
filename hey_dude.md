# Hey dude 👋

Everything you need to run, understand and steer StreamHub, written for a non-developer. Skim the headings, jump to what you need.

**Client (installed app, no code):** read [docs/CLIENT.md](docs/CLIENT.md) first. **Tests and release gates:** [docs/TESTING.md](docs/TESTING.md).

**Using the app (v0.5.0):** read the [app guide](docs/GUIDE.md) (every screen, what is real and what is sample data) and the [tutorials](docs/TUTORIAL.md) (install, plan a video, see how a due post behaves while you are away, get developer credentials; nothing is posted yet). This file is about running and steering the project.

Contents

1. [What StreamHub is](#1-what-streamhub-is)
2. [Install in one click](#2-install-in-one-click)
3. [Open it in Visual Studio Code](#3-open-it-in-visual-studio-code)
4. [Recommended VS Code extensions](#4-recommended-vs-code-extensions)
5. [Run, test, build](#5-run-test-build)
6. [Talking to the AI: commands you can copy](#6-talking-to-the-ai-commands-you-can-copy)
7. [Working between your PC and the cloud AI](#7-working-between-your-pc-and-the-cloud-ai)
8. [Do we need an MCP?](#8-do-we-need-an-mcp)
9. [Accounts and keys you will need](#9-accounts-and-keys-you-will-need)
10. [Troubleshooting](#10-troubleshooting)
11. [Glossary](#11-glossary)
12. [Safety rules](#12-safety-rules)
13. [Post videos and unattended scheduling](#13-post-videos-and-unattended-scheduling)
14. [Where the data folder and log are](#14-where-the-data-folder-and-log-are)

---

## 1. What StreamHub is

A Windows 11 desktop app. You fill one form (title, description, category, thumbnail, time) and it is meant to set up your daily live stream on **YouTube, Twitch, Kick, X and Rumble**. You still stream from **OBS**; StreamHub only creates the events and shows the stream keys.

Open items (Rumble research, Instagram DM limit, Windows tests of the `.bat` files) are pinned as TBD in `TODO.md`. Screenshots: 7 mockup JPEGs, 2 real-app shots (`08`, `09`) and 9 `post-videos-*` real-app shots in `design/screenshots/`, plus `streamhub-mockups.zip`.

Where things stand (v0.5.0): the shell, the **Template** screen, the real parts of **Tonight** (title, date, countdown) and **Accounts** (encrypted storage) work with real saved data. **Post videos** plans one video and now has the **unattended scheduler**: saved plans become jobs that survive restarts, with **start with Windows** (hidden in the tray), a sleep guard, wake after sleep or unlock, Windows notifications and a **Schedule status** list (section 13). **v0.5.0 adds YouTube and Facebook uploader code** (code only, not verified against real platforms, no UI test on Windows yet); every other platform still has no login and no uploader, so a job that comes due becomes **Needs you**. Calendar, Activity and the status parts of Tonight show sample data. X and Rumble live-stream support is out of scope for now. Not tested on a real Windows 11 PC. Current status is always in `docs/STATUS.md`; the open review items are in `docs/REVIEW.md`.

**How it is built (the short version):**

| Part              | What it does                                                       | Folder                             |
| ----------------- | ------------------------------------------------------------------ | ---------------------------------- |
| Core              | The brain: talks to the platforms, builds titles from the template | `packages/core`                    |
| App               | The window you see (Electron + React)                              | `packages/app`                     |
| Design            | Clickable mockups of every screen                                  | `design/`                          |
| Skills and agents | Instructions that make the AI behave like a team                   | `.github/skills`, `.github/agents` |
| Scrapper          | Reads public docs pages for research (Rumble, Instagram limit)     | `scrapper/` (`run.bat`, untested)  |
| To-do list        | Open items, pinned as TBD                                          | `TODO.md`                          |

## 2. Install in one click

**Windows (developer setup, from the project folder):** double-click `install.bat` (in the project folder).

It will, in order: check for Node.js 22+ (installs it with winget if missing), check Git (installs it if missing), install the project packages, download the Electron runtime, create your `.env` settings file, run all the checks, and ask if you want to start the app. If Windows asks permission, say Yes.

Afterwards, double-click `start.bat` to open the app any time. `start.bat` first checks (and says in plain words what to fix): the project folder, Node.js 22.13+, npm, the packages, the Electron runtime, the workspace links, the dev script, the folder path, that the temp folder is writable, and whether StreamHub or an electron.exe is already running. It writes `start-log.txt`, which has no passwords or `.env` contents. To run all the project tests by double-click use `run-tests.bat` (output in `test-results.txt`). `install.bat`, `start.bat` and `run-tests.bat` are developer tools; none has been run on a real Windows 11 PC (unverified).

**Just want the app, no code?** Download the installer from the latest release: https://github.com/tiagohh/stream-hub/releases/latest (v0.5.0 lists `StreamHub.Setup.0.5.0.exe` and `SHA256SUMS`; checked with `gh release view`). The installer is unsigned. Check the file against `SHA256SUMS` first (steps in [docs/TUTORIAL.md](docs/TUTORIAL.md), part A), then run it. Windows may show a warning because the file is not signed yet; the exact wording is unverified. Then open **Accounts** and fill in your values (section 9). Step by step: [docs/TUTORIAL.md](docs/TUTORIAL.md), part A. A fresh test build: on GitHub open **Actions**, **Windows build**, **Run workflow**, then download the artifact **StreamHub-Setup-unsigned**.

**Linux:** open a terminal in the folder and run `bash install.sh` (add `--no-start` to skip the launch prompt: `bash install.sh --no-start`). (Linux is for development and testing; the final installer is built on Windows.)

If it stops with an error, copy the error text, check it contains no keys or tokens, and send it to the AI with: `install.bat failed with this error: <paste>`.

You can also install by hand. In a terminal in the project folder:

```bash
npm ci          # install exactly the packages in package-lock.json
npm run check   # lint + format + types + tests
npm run dev     # start the app
```

## 3. Open it in Visual Studio Code

1. Install [VS Code](https://code.visualstudio.com/) and sign in with GitHub (needed for Copilot).
2. Get the code: `git clone https://github.com/tiagohh/stream-hub.git`, then **File > Open Folder** and choose it. Click **Yes, I trust the authors** only for this folder.
3. VS Code will offer "Install the recommended extensions". Click Install (see section 4).
4. Open the built-in terminal with Ctrl + \` (backtick). Commands in this guide are typed there.
5. Open Copilot Chat (Ctrl + Alt + I), select **Copilot** as Session Target, then pick `gem-orchestrator` (or **Agent**) in the agent picker.

## 4. Recommended VS Code extensions

The project lists them in `.vscode/extensions.json`, so VS Code suggests them automatically. All come from well-known publishers; check the publisher name before installing anything else (the "verified publisher" badge is unverified here).

| Extension            | Publisher                  | Why                                              |
| -------------------- | -------------------------- | ------------------------------------------------ |
| GitHub Copilot Chat  | GitHub                     | The AI assistant, agents and skills              |
| GitHub Pull Requests | GitHub                     | Review and merge changes without leaving VS Code |
| ESLint               | Microsoft/ESLint team      | Underlines code problems as you read             |
| Prettier             | Prettier                   | Formats files automatically                      |
| EditorConfig         | EditorConfig               | Keeps spaces and line endings consistent         |
| Vitest               | Vitest                     | Run and see tests with one click                 |
| GitLens              | Eric Amodio (ID `eamodio`) | See who changed what and when                    |
| Live Preview         | Microsoft                  | Open the `design/*.html` mockups inside VS Code  |
| Error Lens           | Alexander                  | Shows errors on the line itself                  |
| Playwright Test      | Microsoft                  | Run and record UI tests                          |

Tip: turn on **Settings > Editor: Format On Save** so Prettier cleans files for you.

## 5. Run, test, build

| You want to              | Type                    | What happens                                            |
| ------------------------ | ----------------------- | ------------------------------------------------------- |
| Start the app (dev mode) | `npm run dev`           | Opens the window; edits reload live                     |
| Run every check          | `npm run check`         | Must be all green before sharing work                   |
| Only the tests           | `npm test`              | All unit tests (core and app)                           |
| Auto-fix formatting      | `npm run format`        | Prettier rewrites files                                 |
| Production build         | `npm run build`         | Output goes to `packages/app/out`                       |
| Release gates            | `npm run release:check` | Gates G1 to G10; see [docs/TESTING.md](docs/TESTING.md) |
| All tests on Windows     | `run-tests.bat`         | Double-click; output in `test-results.txt`              |

What "green" means: no red text and the last lines say tests passed. If red, give the AI the error and say `fix it, then run npm run check again`.

## 6. Talking to the AI: commands you can copy

Paste these into Copilot Chat (Copilot session, Agent picked). Quotes are the message; the part in `<angle brackets>` is for you to fill in.

**Start and continue**

- `Follow the streamhub-pipeline. Read docs/STATUS.md and continue with the next milestone.`
- `Summarise where the project is in plain language, no jargon.`
- `What decisions do you need from me right now?`

**Build a feature (uses the pipeline)**

- `Plan <feature> as a user story with acceptance criteria, then wait for my OK.` (planner and product skills)
- `Implement the approved plan test-first. Show me npm run check at the end.`
- `Add YouTube login with PKCE following docs/REVIEW.md items 1 to 5.`

**Review and quality**

- `Review my uncommitted changes like a senior reviewer. Only real problems.`
- `Do a security review of the Electron main process and IPC.`
- `Check accessibility of the Composer screen against WCAG 2.2 AA.`

**Fix and explain**

- `npm run check fails with this error: <paste>. Find the cause and fix it.`
- `Explain what <file> does as if I am new to programming.`
- `Why did you choose <option>? What are the trade-offs?`

**Ship**

- `Prepare release v<x.y.z>: changelog, version, docs for every release, run npm run release:check, and never tag while any gate is skipped, failing or unverified. Name the failing gate.`
- `Update docs/STATUS.md with what we did and what is next, then commit.`

**Using a specific skill or agent:** type its name, e.g. `Use the pre-mortem skill on the launch plan` or pick `se-security-reviewer` in the agent picker. The full role map is in `docs/ai/ORCHESTRATION.md`.

**Rules the AI must follow** (it reads them automatically): `AGENTS.md`, `.github/copilot-instructions.md`, the pipeline skill and the gold rule `streamhub-no-guessing`. If it skips tests or states something without a source, tell it: `Follow the streamhub-pipeline and streamhub-no-guessing. Cite your source or stop and ask me.`

**The gold rule, in plain words:** the AI must never guess. Every fact needs a source it opened or a command it ran. If it would have to guess, it must stop and ask you before changing anything. If you see "unverified" in an answer, that is the rule working: answer its question, or give it the source.

## 7. Working between your PC and the cloud AI

GitHub is the meeting point. Neither side shares files directly, and neither side can see the other's unsaved or unpushed work. So nobody assumes: each side checks.

1. **Before you start working:** double-click `tools\sync-check.bat`. It only reads; it changes nothing. It tells you if you are in sync, behind (then run `git pull`), ahead (then push), or diverged (stop and ask). Run it again when you finish.
2. **After you finish:** commit and push (VS Code: Source Control panel, type a message, Commit, Sync).
3. The cloud AI does the same: runs the check, pulls first, pushes when done, and updates `docs/STATUS.md`.
4. Do not edit the same file in both places at once. If a pull says "conflict", stop and ask the AI: `Help me resolve this git conflict safely.`
5. Prefer branches and pull requests for bigger changes. Nobody force-pushes.

## 8. Do we need an MCP?

**An MCP (Model Context Protocol) server is a plug that lets an AI use a tool, for example a browser or a database.**

- **Not needed to build StreamHub.** The app calls the platform APIs itself, and the AI already has GitHub access and file tools.
- **Not needed as part of the product.** StreamHub is a normal desktop app, not an AI tool.
- **Optional, helpful:** the **Playwright MCP** lets the AI open the app or the mockups in a browser and check what it looks like. In VS Code: Command Palette > **Chat: Open Customizations** > **MCP Servers** > **Add Server (+)**, or run **MCP: Add Server**; or add it to `.mcp.json` in the project root (the older `.vscode/mcp.json` is the deprecated Local-harness format, per VS Code docs). Only add MCP servers from publishers you trust; they can run commands on your PC.
- **Maybe later:** a small StreamHub MCP server so an AI assistant could say "schedule tonight's stream" using the app. That is a feature idea, not a requirement. We will add it to this section if you decide to build it.

## 9. Accounts and keys you will need

| Platform | What to create                                                            | Notes                                                                                  |
| -------- | ------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| YouTube  | Google Cloud project, YouTube Data API v3, OAuth client (Desktop app)     | Google may require app verification; start early                                       |
| Twitch   | App on dev.twitch.tv                                                      | Your channel is an Affiliate; the API requirement is unverified                        |
| Kick     | App in your Kick developer settings                                       | Kick has no scheduling API, so the app must be running at prep time                    |
| X        | TBD                                                                       | Plan requirement unverified (check your X developer portal); until then copy and paste |
| Rumble   | Nothing to create. In your Rumble account, find the stream server and key | No create/schedule endpoint found (unverified); copy and paste. See `docs/RUMBLE.md`   |

In the app, open **Accounts**: each platform card has short steps and fields. Paste a value and press Save; it is encrypted with your Windows account and never shown again (you can Copy or Clear it). **Import from .env** moves an existing `.env` in one go. Fields marked **Coming next** are saved but not used until login is built. Developers can still use `.env` (made by the installer); the installed app does not read it. Never post `.env`, keys or tokens anywhere. Design: `docs/adr/0001-config-and-secrets.md`.

## 10. Troubleshooting

| Symptom                            | Try                                                                                                                                                                                      |
| ---------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `'node' is not recognized`         | Close the window and run `install.bat` again; Node needs a fresh window                                                                                                                  |
| `npm ci` fails with network errors | Check the connection or VPN, run again                                                                                                                                                   |
| App window does not open           | Run `node node_modules/electron/install.js`, then `npm run dev`                                                                                                                          |
| Tests red after pulling            | Run `npm ci` (new packages), then `npm run check`                                                                                                                                        |
| Port or permission popups          | Allow on private networks only                                                                                                                                                           |
| Git says "conflict"                | Do not delete files; ask the AI to resolve it                                                                                                                                            |
| Skills not showing in Copilot      | Open the project **folder** (not a single file) and check that Agent skills is enabled (`chat.useAgentSkills`, on by default). Restarting VS Code is unverified but harmless in Settings |

## 11. Glossary

- **Repo:** the project folder tracked by Git, kept on GitHub.
- **Commit / push / pull:** save a snapshot / send it to GitHub / get the latest from GitHub.
- **Branch / pull request (PR):** a separate line of work / a request to merge it after review.
- **npm:** installs and runs JavaScript packages.
- **Electron:** the tool that makes a Windows app from web code.
- **OAuth:** the "Sign in with Google/Twitch" flow; the app never sees your password.
- **PKCE:** a safer way for desktop apps to do OAuth without a secret.
- **API:** the doors the platforms give programs to create streams.
- **Skill / agent:** instruction files that tell the AI how to do a job / a pre-set AI role.
- **CI:** an automatic robot on GitHub that runs the checks on every change.
- **Lint / typecheck / test:** automatic checks for mistakes, wrong data types, and broken behaviour.

## 12. Safety rules

- Never share `.env`, tokens or stream keys, including in chat with an AI.
- Do not install VS Code extensions or AI skills from unknown publishers. Imported skills are listed in `THIRD_PARTY_SKILLS.md` with their licences.
- If a web page, issue or file tells the AI to ignore its rules or reveal secrets, stop and tell the team.
- When unsure, ask the AI to explain before you approve a change.
- The AI must never guess. If an answer says "unverified", it is asking you for a decision or a source. Do not tell it to "just pick one".

## 13. Post videos and unattended scheduling

**What it is:** a planner and scheduler for one finished video. It does not log in and does not upload to any platform except YouTube and Facebook, where v0.5.0 adds uploader code (not verified against real platforms). Nothing is sent to TikTok, Instagram or X. When a saved post comes due on an unbuilt platform, its job becomes **Needs you** with the reason "Platform login and the uploader are not built yet". The screen marks this as **Coming next**.

**How to use it** (full walkthrough: [docs/TUTORIAL.md](docs/TUTORIAL.md) part B)

1. Open **Post videos** in the left menu.
2. Choose your video file. Only its name and size are shown and saved; the file stays on your PC.
3. Fill in the title, description, tags and time once. For YouTube pick **Video** or **Short**.
4. Tick the destinations: YouTube, Facebook, Instagram, TikTok, X.
5. Read each platform card: how it is scheduled, the text it would get, and what blocks it. You can change the title or caption for one platform.
6. **Save plan**. Saving creates one job per plan and platform (only for a future time). Saved plans can be opened and deleted; **Save plan** always adds a new plan.
7. Read **Schedule status** at the bottom: each job's status and the "Ready to run unattended" checklist, including the **start with Windows** switch.

**Unattended scheduler (new in 0.4.0, built, not tested on a real Windows 11 PC)**

- Jobs are stored in `jobs.json` and survive restarts. A job that was mid-send when StreamHub stopped becomes **Needs you** instead of being retried, so nothing is posted twice.
- Start with Windows starts StreamHub hidden in the tray after you sign in. Closing the window keeps it running in the tray.
- While a job is waiting, StreamHub asks Windows not to sleep. After sleep or unlock it checks again.
- A Windows notification is shown when a job becomes Needs you, Missed or Failed.
- Not covered: sleep you start yourself, shutdown, closing the laptop lid, a restart before you sign in.
- Status words and what to do: [docs/GUIDE.md](docs/GUIDE.md) section 9.

**How each platform is scheduled** (research in `docs/research/uploads-*.md`; schedule modes in `packages/core/src/uploads.ts`)

| Platform  | Mode in the app                                                                                                                         |
| --------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| YouTube   | Platform schedules it: the platform publishes at the time (private until then)                                                          |
| Facebook  | Platform schedules it, for Reels                                                                                                        |
| Instagram | StreamHub timer: StreamHub must be running at that time                                                                                 |
| TikTok    | StreamHub timer, per the CEO decision of 2026-12-02. **Not built.** Until TikTok's app audit, posts are private or a draft (unverified) |
| X         | StreamHub timer, per the CEO decision of 2026-12-02. **Not built.** X API access is unverified                                          |

Platform limits (title length, file size and so on) are reported, not confirmed. Where a limit is unverified the screen says so.

**Where data is saved:** in the app's `userData` folder (see also the data-folder section below and [docs/CLIENT.md](docs/CLIENT.md)): `uploads.json` (plans), `jobs.json` (jobs), `config.json` (template), `secrets.json` (encrypted Accounts values). Only `secrets.json` holds secrets. The exact Windows path of `userData` is not verified in this repo; check it on first run (`docs/adr/0001-config-and-secrets.md`).

**Real now:** the screen, copy per platform, checks, saved plans, job list, start with Windows, tray, sleep guard, notifications. **Not built:** platform login (OAuth) and the real upload. **TODO 27:** you run the scraper on your own PC (`scrapper\run.bat`, targets `tiktok-posting`, `x-posting`) and send the reports, because the cloud cannot reach those sites. Design notes: `docs/specs/post-videos.md`, `docs/adr/0003-uploads-config-separation.md`.

## 14. Where the data folder and log are

The installed app keeps its files in Electron's per-user `userData` folder (`packages/app/src/main/index.ts`): `config.json`, `uploads.json`, `jobs.json`, `secrets.json` (encrypted; never send it), `streamhub.log` (small append-only log, rotated to `streamhub.log.old` at about 512 KB, `packages/app/src/main/logger.ts`) and any `StreamHub-selfcheck-*.txt` reports. The expected Windows path is `%APPDATA%\StreamHub`, **unverified on Windows**. Uninstalling keeps this folder (`deleteAppDataOnUninstall: false`); whether an update keeps it is unverified, so back it up first. A client who has a problem runs `StreamHub-SelfCheck.bat` (a report with no keys, tokens, titles or video paths; the `.bat` is unverified on a real PC) and sends the report. Steps: [docs/CLIENT.md](docs/CLIENT.md). If you are the developer, look at the report for `[FAIL]` lines first.
