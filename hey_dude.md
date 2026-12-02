# Hey dude 👋

Everything you need to run, understand and steer StreamHub, written for a non-developer. Skim the headings, jump to what you need.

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
13. [Post videos](#13-post-videos)

---

## 1. What StreamHub is

A Windows 11 desktop app. You fill one form (title, description, category, thumbnail, time) and it sets up your daily live stream on **YouTube, Twitch, Kick, X and Rumble**. You still stream from **OBS**; StreamHub only creates the events and shows the stream keys.

Open items (Rumble research, Instagram DM limit, Windows tests of the `.bat` files) are pinned as TBD in `TODO.md`. Mockups: 7 JPEGs plus 9 `post-videos-*` real-app shots in `design/screenshots/` and `streamhub-mockups.zip`, made for the Windows desktop window (one narrow-window view).

Where things stand: the shell and the Template/Tonight screens work with real saved settings, and the new **Post videos** screen plans a video post (section 13). X and Rumble live-stream support is out of scope for now. Platform logins and the real scheduler are the next milestones. Current status is always in `docs/STATUS.md`; the open review items are in `docs/REVIEW.md`.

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

**Windows:** double-click `install.bat` (in the project folder).

It will, in order: check for Node.js 22+ (installs it with winget if missing), check Git (installs it if missing), install the project packages, download the Electron runtime, create your `.env` settings file, run all the checks, and ask if you want to start the app. If Windows asks permission, say Yes.

Afterwards, double-click `start.bat` to open the app any time.

**Just want the app, no code?** Release assets (installer and `SHA256SUMS`): see GitHub Releases once published. The installer is unsigned. Until then, on GitHub open **Actions**, then **Windows build**, then the latest green run, and download the artifact **StreamHub-Setup-unsigned** (a zip that contains `StreamHub Setup <version>.exe`). Run it. Windows may show a blue "protected your PC" warning because the file is not signed yet; the exact wording is unverified. Then open **Accounts** and fill in your values (section 9). To make a fresh build: Actions, Windows build, **Run workflow**.

**Linux:** open a terminal in the folder and run `bash install.sh`. (Linux is for development and testing; the final installer is built on Windows.)

If it stops with an error, copy the text and send it to the AI with: `install.bat failed with this error: <paste>`.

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

| You want to              | Type             | What happens                          |
| ------------------------ | ---------------- | ------------------------------------- |
| Start the app (dev mode) | `npm run dev`    | Opens the window; edits reload live   |
| Run every check          | `npm run check`  | Must be all green before sharing work |
| Only the tests           | `npm test`       | All unit tests (core and app)         |
| Auto-fix formatting      | `npm run format` | Prettier rewrites files               |
| Production build         | `npm run build`  | Output goes to `packages/app/out`     |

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

- `Prepare release v<x.y.z>: changelog, version, checks, Windows installer steps.`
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

## 13. Post videos

**What it is:** a planner for one finished video. It does not log in to anything and does not upload. Nothing is sent to YouTube, TikTok, Facebook, Instagram or X. The screen marks that as **Coming next**.

**How to use it**

1. Open **Post videos** in the left menu.
2. Choose your video file. Only its name and size are shown; the file stays on your PC.
3. Fill in the title, description, tags and time once. For YouTube pick **Video** or **Short**.
4. Tick the destinations: YouTube, TikTok, Facebook, Instagram, X.
5. Read each platform row: how it would be scheduled, the text it would get, and what blocks it. A blocked platform does not block the others. You can change the title or caption for one platform.
6. Save the plan. You can list and delete saved plans later.

**How each platform is scheduled** (from our research in `docs/research/uploads-*.md`)

| Platform  | Mode                                                                              |
| --------- | --------------------------------------------------------------------------------- |
| YouTube   | Native: the platform publishes at the time (private until then)                   |
| Facebook  | Native for Reels                                                                  |
| Instagram | Timer in the app: StreamHub must be running at that time                          |
| TikTok    | Manual finish: a draft with no caption that expires after 24 hours; you finish it |
| X         | Manual finish                                                                     |

Platform limits (title length, file size and so on) are reported, not confirmed. Where a limit is unverified the screen says so.

**Where plans are saved:** in `uploads.json` in the app's `userData` folder, next to `config.json` and `secrets.json`. It holds no secrets. The exact Windows path of `userData` is not verified in this repo; check it on first run (`docs/adr/0001-config-and-secrets.md`).

**Real now:** the screen, copy per platform, checks, saved plans. **Coming next:** platform login (OAuth) and the real upload. Design notes: `docs/specs/post-videos.md`, `docs/adr/0003-uploads-config-separation.md`.
