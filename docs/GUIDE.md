# StreamHub guide (v0.4.1)

For the owner, not for developers. Clients who only install the app: see [CLIENT.md](CLIENT.md). Every statement here comes from the app's code or from a repo document; where it could not be verified it says **unverified**. Step-by-step walkthroughs are in [TUTORIAL.md](TUTORIAL.md); a setup guide for the project itself is [hey_dude.md](../hey_dude.md).

Contents

1. [The most important facts](#1-the-most-important-facts)
2. [What works today and what does not](#2-what-works-today-and-what-does-not)
3. [Install from the release](#3-install-from-the-release)
4. [First run](#4-first-run)
5. [Tour of every screen](#5-tour-of-every-screen)
6. [Accounts in detail](#6-accounts-in-detail)
7. [Post videos step by step](#7-post-videos-step-by-step)
8. [Running unattended (preparing the PC)](#8-running-unattended-preparing-the-pc)
9. [Job status words](#9-job-status-words)
10. [Start with Windows, tray and sleep](#10-start-with-windows-tray-and-sleep)
11. [Scheduling modes per platform](#11-scheduling-modes-per-platform)
12. [Where your data is stored](#12-where-your-data-is-stored)
13. [Troubleshooting](#13-troubleshooting)
14. [FAQ](#14-faq)
15. [Glossary](#15-glossary)
16. [Screenshots](#16-screenshots)

---

## 1. The most important facts

- **In v0.4.1 nothing is uploaded, posted or scheduled on any platform** (unreleased working tree: the Accounts YouTube and Facebook Connect buttons do contact Google and Meta to sign in, see section 6, and the YouTube and Facebook uploaders exist in code, unverified against the real services; this guide's screens do not yet show them as working). There is no platform login and no uploader. When a saved post comes due, StreamHub marks it **Needs you** and tells you it could not send it (`packages/app/src/main/scheduler.ts`, `notBuiltRunner`).
- StreamHub never touches your video stream. Streaming stays in OBS.
- Several screens show **sample data**, not your real situation (table below). A "Coming next" banner marks most of them.
- Not tested on a real Windows 11 PC yet (`docs/STATUS.md`).

## 2. What works today and what does not

| Area                                                                 | Today (v0.4.1)                                                                              | Evidence                                                                    |
| -------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| Install from GitHub Releases                                         | Works as a download; unsigned                                                               | `gh release view`: v0.4.1 with `StreamHub.Setup.0.4.1.exe` and `SHA256SUMS` |
| Template screen (daily title, description, time, days, prep lead)    | **Real**: saved on this PC                                                                  | `Composer.tsx`                                                              |
| Tonight: title, date, countdown, time range, time zone, prep         | **Real** (computed from your template)                                                      | `Tonight.tsx`                                                               |
| Tonight: readiness, checklist, platform lanes, thumbnail, OBS keys   | **Sample data**                                                                             | `Tonight.tsx` (fixed text; banner "Platform status is a preview")           |
| Calendar                                                             | **Sample data**, buttons do nothing                                                         | `Calendar.tsx`                                                              |
| Activity                                                             | **Sample data**, filters and buttons do nothing                                             | `Activity.tsx`                                                              |
| Accounts: save, copy, clear, import from `.env`                      | **Real**, encrypted with Windows                                                            | `Accounts.tsx`, `secrets.ts`                                                |
| Accounts: Connect buttons (except YouTube and Facebook, unreleased)  | **Disabled**, not built                                                                     | `Accounts.tsx`                                                              |
| Post videos: plan, checks, saved plans                               | **Real**: saved on this PC                                                                  | `PostVideos.tsx`                                                            |
| Post videos: Schedule status list and start-with-Windows switch      | **Real** (reads the saved jobs and the Windows setting)                                     | `ScheduleStatus.tsx`                                                        |
| Post videos: sign in, upload, publish                                | **Not built.** Due jobs become Needs you                                                    | `notBuiltRunner`                                                            |
| Any change on YouTube, Twitch, Kick, X, Rumble, TikTok, Facebook, IG | **Nothing is sent.** The adapters in `packages/core/src/adapters` are not called by the app | no import of them anywhere in `packages/app/src/main` (searched)            |
| Command palette (Ctrl K)                                             | Opens; entries only show a pop-up message, typing does nothing                              | `App.tsx`                                                                   |
| TikTok and X timer posting (CEO decision 2026-12-02)                 | **Decided, not built**                                                                      | `docs/specs/post-videos.md`                                                 |

## 3. Install from the release

1. Open https://github.com/tiagohh/stream-hub/releases/latest. At the time of writing the latest release is **v0.4.1** (verified with `gh release view`).
2. Under **Assets** download the installer (`StreamHub.Setup.0.4.1.exe` as listed on GitHub) and `SHA256SUMS`.
3. Run the installer. It is **unsigned**, so Windows may warn you. The exact SmartScreen wording is **unverified**; `README.md` and the release notes say a warning may appear.
4. The installer is not one-click: the build settings let you choose the install folder and install for the current user only (`packages/app/electron-builder.yml`: `oneClick: false`, `perMachine: false`, `allowToChangeInstallationDirectory: true`). The exact screens you will see are **unverified** (nobody has used it on a real Windows 11 PC).
5. Check the download **before you run it**. In PowerShell run `Get-FileHash .\StreamHub.Setup.0.4.1.exe -Algorithm SHA256` in the folder that holds the file (the same command and algorithm the build uses, `.github/workflows/windows-build.yml:41`). Open `SHA256SUMS` in Notepad and compare the long code. Capital or small letters do not matter, but every character must match. The name written inside `SHA256SUMS` is `StreamHub Setup 0.4.1.exe` (spaces), different from the downloaded name, so compare the code only. If it differs, delete the file and do not run it. This catches a damaged or swapped download; both files come from the same release page, so it is not a proof of who made them.
6. Uninstalling does not delete your saved data (`deleteAppDataOnUninstall: false`). The unreleased build adds a prompt (default: keep); see `docs/CLIENT.md` section 8.
7. **Updating:** close StreamHub (tray icon, **Quit**), back up the data folder (section 12), download the new installer, check its hash the same way and run it over the old one. Whether your data is kept on update is **unverified** (no test on a real PC); there is no automatic update. Client-oriented version: [CLIENT.md](CLIENT.md) section 3.

## 4. First run

1. Start StreamHub from the Start menu entry (name and place of the shortcut: **unverified**). The window opens on **Tonight**.
2. If the window was closed earlier, StreamHub is still running in the tray and the Start menu entry brings the existing window back (single instance, `index.ts`).
3. The window is 1280 x 820 and can be made smaller (minimum width 760).
4. First start-up defaults (`config.tsx`, `shared/config.ts`): title pattern `Dev Stream – {weekday} · {topic}`, topic `Building a stream scheduler`, description `Daily dev stream. Questions welcome in chat.`, start `20:00`, duration 2 h, days Mon to Fri, prep lead 5 min, time zone taken from this PC. These are examples; change them on **Template**.
5. Go to **Accounts** only when you have values to save (section 6). Nothing needs them yet except stream keys you may want stored for later.
6. The left side bar shows "N saved settings" and "Stored on this PC only".

## 5. Tour of every screen

Left menu: **Tonight** (G T), **Calendar** (G C), **Template** (G E), **Post videos** (G V), **Accounts** (G A), **Activity** (G L). "G T" means press G, then T, while not typing in a field. The top bar shows where you are and a search box that opens the palette.

### 5.1 Tonight (real data in part)

Real: the eyebrow date, heading "Tonight's stream" or "Next stream", the countdown ("Goes live in" or "Live since"), the **Stream title** box, the time range, time zone and `#tags` chips (the tags are a fixed default, `dev` and `opensource`; you cannot change them), and the sentence "Prep runs automatically at HH:MM". It looks at the next 8 days for a day in your template that has not ended.

- **Stream title** (text box): editing it and leaving the box saves a title for that one day only. This is the only part of Tonight that saves anything.
- "No upcoming stream" appears when no day is ticked in Template.

Not real (fixed sample text, under the banner "Coming next: Platform status is a preview"):

- Buttons **Preview** and **Schedule everywhere** only show a pop-up message ("Preview opened", "Scheduling on 3 platforms…"). They schedule nothing.
- The sentence "Prep runs automatically at HH:MM" describes a plan: nothing runs at that time in v0.4.1 (no code applies a title to any platform).
- **Readiness** "3 of 5 platforms", the progress bar, the **Go-live checklist** (Accounts healthy, YouTube event created, Twitch weekly segment, Kick applies, X needs you, Rumble needs you), the **Platforms** lanes with their "Scheduled", "Waiting" and "Ready" chips, and the **Open X** / **Open Rumble** links are sample.
- **Copy text** and **Mark done** on the X and Rumble lanes only show a pop-up. Nothing is copied or marked.
- **Thumbnail** card with **Replace** and **Use yesterday's**: sample, pop-ups only.
- **OBS stream keys**: masked sample strings. The **Copy** buttons show "YouTube key copied" and similar, but **copy nothing**. To copy a saved X or Rumble value use **Accounts**. The chip "Soon · push to OBS" marks a feature that does not exist.

### 5.2 Calendar (sample)

Week 49, 30 Nov to 6 Dec, with a table of platforms by day (YouTube, Twitch, Kick, X, Rumble), a legend (Done, Waiting for start time, Needs you, off), a "Selected: Thursday 3 Dec" panel with **Title for this day**, **Thumbnail** / **Replace**, **Skip this day** / **Skip** and **Save for this day only**. The ‹, **This week** and › buttons do nothing. **Save for this day only** shows "Saved and synced" but saves nothing. Everything is fixed sample text. Use Tonight's title box for the one real per-day title.

### 5.3 Template (real)

Page title "Daily template", button **Save template** (disabled until everything is valid). A green "Template saved" chip appears after saving.

| Field                                       | What to enter                                                                                                                   |
| ------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| **Title pattern**                           | The title with variables `{date}`, `{weekday}`, `{topic}`. Cannot be empty                                                      |
| **Topic**                                   | Replaces `{topic}`                                                                                                              |
| **Description**                             | Free text                                                                                                                       |
| **Start (<your zone, e.g. Europe/Berlin>)** | `HH:MM`, 24 hour (for example `20:00`)                                                                                          |
| **Duration**                                | For example `2 h`, `90 min`, `1 h 30 min` or `1.5 h`. A plain number such as `90` counts as minutes                             |
| **Days**                                    | Mon to Sun buttons; at least one                                                                                                |
| **Prep lead time**                          | For example `5 min`; "when Twitch and Kick receive the day's title" is the on-screen hint, but nothing sends titles to them yet |

The right side shows one preview card per platform (YouTube with `Title n/100`, Twitch `n/140`, Kick, X, Rumble) from your pattern. The card text "Copied to your clipboard when it's time to post" (X, Rumble) is **not implemented**: no code does it. The template has no fields for tags, category or time zone (the zone is the PC's zone at first start; `TODO.md` item 19 lists a zone picker as to do).

### 5.4 Post videos (real planner, nothing sent)

See [section 7](#7-post-videos-step-by-step).

### 5.5 Accounts (real storage)

See [section 6](#6-accounts-in-detail).

### 5.6 Activity (sample)

"Last 7 days": sample events (a Kick 401 error, Twitch, YouTube, X and Rumble entries dated Wednesday 2 Dec and Tuesday 1 Dec) under the banner "Activity preview". The chips All, Errors, YouTube, Twitch, Kick, X, Rumble are not clickable filters. **Reconnect Kick** shows a pop-up, **Retry apply** and **Show details** do nothing. None of it happened. Your real job results are on **Post videos**, under Schedule status.

### 5.7 Command palette (Ctrl K)

Opens a box "Type a command…" with seven suggested commands (for example "Schedule tonight everywhere", "Skip tomorrow"). Clicking one shows its name as a pop-up and does nothing else; typing does not filter. **Esc** or a click outside closes it.

## 6. Accounts in detail

Header: "Accounts and keys" with "N of 9 saved". Values are encrypted with your Windows account and never shown again.

**How values are kept** (card text and `index.ts`, `secrets.ts`): encrypted with Windows (DPAPI through Electron's safeStorage) in `secrets.json` inside your user profile (see section 12), not in the app folder. It protects against other Windows users, not against other programs running as you. If this PC cannot encrypt, saving is refused and a red notice says "This PC cannot protect saved values"; nothing is written as plain text.

### Fields (9)

| Platform card    | Field label          | Looks like | Used by the app today                                                              |
| ---------------- | -------------------- | ---------- | ---------------------------------------------------------------------------------- |
| YouTube (Google) | Google client ID     | text       | no ("Used when login arrives")                                                     |
|                  | Google client secret | hidden     | no                                                                                 |
| Twitch           | Twitch client ID     | text       | no                                                                                 |
|                  | Twitch client secret | hidden     | no                                                                                 |
| Kick             | Kick client ID       | text       | no                                                                                 |
|                  | Kick client secret   | hidden     | no                                                                                 |
| X                | X stream key         | hidden     | marked as used now, but no screen reads it; **Copy** is the only way to get it out |
| Rumble           | Rumble server URL    | text       | same                                                                               |
|                  | Rumble stream key    | hidden     | same                                                                               |

There are no fields for TikTok or Instagram yet. Facebook (unreleased) has three: **Meta App ID**, **Meta App secret** and **Facebook Page ID**. Each card except YouTube and Facebook also has a disabled **Connect** button with the chip "Coming next".

**Facebook Connect (unreleased working tree, not tested against real Meta).** The "Facebook Reels (Meta)" card has **Connect Facebook** / **Disconnect Facebook** with a status chip: Not connected, Connected, Secret store unavailable, App ID missing, Page not chosen, or Could not check (with **Retry check**). Connect is disabled when the App ID is missing, the Page is not chosen, or secure storage is unavailable. **The Page is chosen by typing its Page ID in the box; there is no list of Pages.** **Disconnect is local only**: it removes the saved Page login and Page ID on this PC; revoking at Meta is **not implemented** (unverified/TODO). Whether Meta accepts the sign-in, how long the Page login lasts, and whether app review is needed are all unverified. How to create the Meta app: [CLIENT.md section 11](CLIENT.md#11-create-your-meta-app-facebook).

**YouTube Connect (unreleased working tree, not tested against real Google).** The Google card has a YouTube **Connect YouTube** / **Disconnect YouTube** button with a status chip: Not connected, Connected, Secret store unavailable, or Client ID missing (Connect is disabled in the last two). **Disconnect is local only**: it removes StreamHub's saved sign-in on this PC; revoking the token at Google is **not implemented** (unverified/TODO). Not tested against real Google. Hints under the button: save your Google client ID first; or Windows secure storage is not available; or, when connected, that Disconnect does not revoke at Google so you can also remove access in your Google account. How to create the Google app: [CLIENT.md section 10](CLIENT.md#10-create-your-google-app-youtube).

### Buttons on each field

- **Save**: enabled once you typed something; stores it encrypted and clears the box. Shows "<label> saved". The chip changes from "Empty" to "Saved". A saved field shows "Saved. Type to replace." as its hint.
- **Copy** (only when saved): puts the value on the clipboard, message "Copied (clipboard clears in 30 s)". The main process clears it after 30 seconds if the clipboard still holds it, and when the app quits. Windows clipboard history (Win+V) may keep a copy; the code comment says Electron cannot opt out.
- **Clear** (only when saved): deletes that value. There is no confirmation question.
- "Saved" means saved and readable on this PC; a value that can no longer be decrypted counts as not saved.

### Import from .env

Card "Import from .env", button **Choose file…**. It reads the nine setting names from a `.env` style file (lines like `NAME=value`; quotes are removed; `#` lines, empty values and other names are ignored; files over 100,000 bytes are refused), saves them encrypted and says "Imported N value(s) from the file". Your `.env` file itself is not changed or deleted, so it stays on disk as plain text: delete it once imported, and never share or commit it. A `.env.example` with the names is in the repository.

### Step lists on the cards

The cards print short steps for getting each platform's values. Only the Kick steps come from an opened source. YouTube, Twitch, X and Rumble steps are partly **unverified**, as the cards themselves say. See [TUTORIAL.md](TUTORIAL.md), part D.

The card "Still to decide" lists open questions: Kick client secret versus the no-secrets rule, X access level, whether Twitch scheduling needs Affiliate or Partner (unverified).

## 7. Post videos step by step

1. Open **Post videos** (G V). A banner says "Coming next: Uploading and publishing". Scheduling is built; nothing is sent to any platform. If YouTube is ticked and not usable, a warning reads "YouTube needs a Google client ID" (no client ID saved) or "YouTube is not connected", with an **Open Accounts** button (unreleased working tree). If Facebook is ticked and not usable, a warning reads "Facebook needs a Meta App ID", "Facebook needs a Page", "StreamHub couldn't check Facebook" or "Facebook is not connected", with **Open Accounts**.
2. **Choose video** (becomes **Change video**): a Windows file dialog titled "Choose your edited video" accepts mp4, mov, m4v, webm, mkv, avi. The screen shows name and size in MB. The file path stays inside the app's main process and is **not saved in the plan** (only name and size).
3. **Shared title**, **Description**, **Tags (comma separated)**.
4. **Publish at (this PC's time zone)**: a date and time picker.
5. **Send to**: tick YouTube, TikTok, Facebook, Instagram, X (YouTube is pre-ticked). Each shows a chip: "Platform schedules it" (YouTube, Facebook), "StreamHub timer" (TikTok, Instagram, X).
6. If YouTube is ticked: **YouTube format** Video or Short.
7. On the right, one card per ticked platform shows its mode, a note, and the text it receives:
   - YouTube and Facebook: a **Title** box; description and tags go as written (Facebook has no tags).
   - Instagram, TikTok, X: a **Caption** box (starts as the shared title) and the button **Fill from title, description and tags**, which builds title, description and hashtags into the caption. Nothing is appended unless you click it.
   - A list of messages: **Blocked:** (for example "Choose a video first.", "Add a title.", "Pick a date and time.", "The scheduled time is in the past."), **Check:** (a reported limit is exceeded; a TikTok audit warning; Short rules are from secondary sources), **Note:** (for example "StreamHub must be running at the scheduled time", "Video length, size and shape are not checked yet.").
   - Limits are reported, not confirmed against official docs; StreamHub never shortens your text.
8. **Save plan** (top right) needs only a title and at least one platform. **It does not enforce the Blocked messages**: a plan with no video or a past time can be saved. A time in the past gets no job.
9. **Saved plans**: **Open** loads a plan into the form (choose the video again; the path was not saved); **Delete** removes it. **Save plan** always adds a **new** plan, it does not replace the one you opened. If you opened and changed a plan, delete the old one to avoid a duplicate job.
10. Saving or deleting creates, moves or cancels jobs (one per plan and platform). A plan with a future time creates one job per ticked platform.
11. **Schedule status** (bottom): list of jobs with title, platform, due time and a status word (section 9), refreshed every 5 seconds, and the checklist in section 8. "Nothing scheduled. Save a plan with a future time." appears when there are no jobs. Cancelled jobs are hidden.

What really happens to a job in v0.4.1 (from `packages/core/src/scheduler.ts`):

- **YouTube and Facebook (platform schedules it):** the app tries to hand the video over **right away** (not at the due time) unless the due time is less than 10 minutes away, in which case it is **Missed**. With no login or file, the try ends at once in **Needs you**. In the unreleased tree a connected YouTube or Facebook with a valid file is actually sent (unverified against the real services); a Facebook Reel needs at least 10 minutes lead (unverified rule) and Facebook publishes it at the due time.
- **Instagram, TikTok, X (StreamHub timer):** the job waits as **Waiting** until the due time, then becomes **Needs you**. More than 6 hours late it becomes **Missed**.
- The sample screenshots in `design/screenshots/post-videos-7` to `9` use sample statuses.

## 8. Running unattended (preparing the PC)

In v0.4.1 this only prepares the PC; nothing will be posted while you are away.

The checklist at the bottom of Post videos is titled "Ready to run unattended":

| Line                                                                                  | Meaning                    | Status                                                                         |
| ------------------------------------------------------------------------------------- | -------------------------- | ------------------------------------------------------------------------------ |
| ✓ / ✕ StreamHub starts with Windows (hidden in the tray) + **Turn on** / **Turn off** | The Windows start-up entry | Real. A note appears if Windows has the entry disabled (Task Manager, Startup) |
| StreamHub asks Windows not to sleep while a post is waiting for it                    | Sleep guard                | Built; "not yet tested on Windows 11"                                          |
| Coming next: Platform sign-in check and video file check                              |                            | Not built                                                                      |

**Before you leave the PC, check:**

1. The start-with-Windows line shows ✓.
2. The PC is plugged in and you did not set it to sleep manually (see below).
3. You are signed in to Windows. StreamHub only starts after you sign in.
4. In Schedule status each post shows **Waiting** (for the timer platforms). In v0.4.1 do not expect **Scheduled on platform** or **Posted**: those need the uploader, which does not exist.
5. Do not use the tray **Quit** unless you accept losing the posts (it warns).

**Not covered** (stated in the app): sleep you start yourself, shutdown, closing the laptop lid, a restart before you sign in to Windows.

**Checking the next morning:** open StreamHub (tray icon or Start menu), go to **Post videos**, read Schedule status. A Windows notification titled "StreamHub needs you" is shown when a job becomes Needs you, Missed or Failed (shown only if Windows supports notifications; behaviour under Focus Assist is **unverified**). In v0.4.1 you should expect Needs you with the reason "Platform login and the uploader are not built yet, so StreamHub could not send this post."

## 9. Job status words

The words on screen, the internal name, when it happens, and what to do.

| On screen                 | Internal      | Meaning                                                                                                                                            | What you do                                                                                                                                                  |
| ------------------------- | ------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Waiting (◔)               | `scheduled`   | Saved, not started. For StreamHub-timer platforms it waits for the due time                                                                        | Keep StreamHub running. Delete or edit the plan to cancel or move it                                                                                         |
| Uploading (↑)             | `uploading`   | StreamHub is handing a platform-scheduled post over                                                                                                | Wait. In v0.4.1 this lasts an instant                                                                                                                        |
| Scheduled on platform (✓) | `on_platform` | The platform holds the post and will publish it itself (StreamHub may be closed)                                                                   | Nothing. **Cannot occur in v0.4.1** (no uploader)                                                                                                            |
| Posting (↑)               | `publishing`  | StreamHub is posting now                                                                                                                           | Wait. In v0.4.1 an instant                                                                                                                                   |
| Posted (✓)                | `published`   | The platform confirmed it                                                                                                                          | Nothing. **Cannot occur in v0.4.1**. The app never shows this without a platform answer                                                                      |
| Needs you (!)             | `needs_user`  | StreamHub could not or must not continue alone. Also after a crash or restart while sending: it may or may not have gone out                       | Read the reason shown under the job. In v0.4.1: the post was **not** sent; post it by hand. After a crash, check the platform first so you do not post twice |
| Missed (!)                | `missed`      | Timer job: more than 6 hours late. Platform-scheduled job: due in under 10 minutes when it was picked up ("Too late to hand this to the platform") | Not posted. Pick a later time or post by hand                                                                                                                |
| Failed (✕)                | `failed`      | Six tries failed (five waits of about 30 s, 2 min, 10 min, 30 min and 30 min, each varied by up to 20%)                                            | Read the reason. **Cannot occur in v0.4.1** because the not-built answer goes to Needs you at once                                                           |
| Cancelled (–)             | `cancelled`   | The plan was changed or deleted before the job started                                                                                             | Hidden from the list. Nothing to do                                                                                                                          |

The 6 hour and 10 minute values are product defaults; the 10 minutes mirrors a Facebook sample constant that is not confirmed as a platform rule (`scheduler.ts` comment).

## 10. Start with Windows, tray and sleep

- **Start with Windows:** on **Post videos** > Schedule status > **Turn on**. StreamHub then starts when you sign in, with `--hidden`, meaning no window opens and only the tray icon appears. If you start it yourself with `--hidden` the same happens. The entry can also be disabled by Windows (Task Manager, Startup tab); the screen tells you if it is.
- **Closing the window** (the X) hides StreamHub in the tray; it keeps running.
- **Tray icon:** click it to open the window. Right-click for a menu: **Open StreamHub**, **Quit**. The tray icon's look and Windows 11 "hidden icons" behaviour are **unverified**.
- **Quit** from the tray: if any job is Waiting or Uploading a box titled "Posts are waiting" says "N scheduled post(s) will not go out if you quit StreamHub." with **Keep running** (default) and **Quit anyway**.
- **Only one copy runs.** Starting it again shows the existing window.
- **Sleep guard:** while any job is Waiting, Uploading or Posting, StreamHub asks Windows to keep the PC from suspending ("prevent-app-suspension"). It does not turn the screen on and does not stop sleep you start yourself. Jobs that the platform already holds do not need it. Behaviour on Windows 11 (including modern standby) is **unverified**.
- **After sleep or screen unlock:** StreamHub checks its jobs again after about 5 seconds (resume) or 1 second (unlock). It also checks at least every 30 seconds.

## 11. Scheduling modes per platform

| Platform  | Mode on screen        | Meaning                                                                                                             | Note from the code                 |
| --------- | --------------------- | ------------------------------------------------------------------------------------------------------------------- | ---------------------------------- |
| YouTube   | Platform schedules it | Uploaded early, private until the time; YouTube publishes. StreamHub may be closed then                             | Uploader not built                 |
| Facebook  | Platform schedules it | "Reels can be scheduled by Facebook. Regular Page videos are not covered yet."                                      | Uploader not built                 |
| Instagram | StreamHub timer       | No scheduling in Instagram's API; StreamHub must be running at the time                                             | Uploader not built                 |
| TikTok    | StreamHub timer       | Until TikTok approves the app (audit), posts can only be private or arrive as a draft you finish in TikTok          | CEO decision 2026-12-02; not built |
| X         | StreamHub timer       | X has no scheduling in its API; StreamHub posts at the time while running. X API access and video limits unverified | CEO decision 2026-12-02; not built |

`docs/STATUS.md` and `TODO.md` (items 16 and 26) still use the words "manual finish" or "manual hand-off" for TikTok and X; `README.md` and `hey_dude.md` say StreamHub timer, not built.

## 12. Where your data is stored

In Electron's per-user `userData` folder (`index.ts`):

| File           | Content                                                       | Secret?   |
| -------------- | ------------------------------------------------------------- | --------- |
| `config.json`  | Template, prep lead, per-day titles                           | no        |
| `uploads.json` | Saved Post videos plans (video name and size, never the path) | no        |
| `jobs.json`    | One job per plan and platform                                 | no        |
| `secrets.json` | Encrypted values from Accounts                                | encrypted |

`streamhub.log` is also in this folder: a small append-only log (time, short message, error text and stack) that rotates to `streamhub.log.old` at about 512 KB (`packages/app/src/main/logger.ts`). The code passes no keys or tokens on purpose, but every error text was not audited, so "no secrets in the log" is **unverified**; read it before sharing. `StreamHub-selfcheck-*.txt` reports are written here too.

The **exact Windows path of `userData` is unverified** (`docs/adr/0001-config-and-secrets.md` says to check it on first run). Do not guess it. A file that cannot be read is renamed to `<name>.corrupt-<time>` and the app starts with defaults, instead of overwriting it. The video files themselves are never copied or stored.

## 13. Troubleshooting

| Symptom                                                                    | What the code says / try                                                                    |
| -------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| Windows warns when running the installer                                   | It is unsigned. Wording unverified. Get it only from the release link                       |
| "This PC cannot protect saved values" on Accounts                          | Saving is blocked until Windows secure storage is available. Cause on a real PC: unverified |
| "Secure storage is only available in the desktop app"                      | You opened it in a browser; use the installed app                                           |
| Save says "Invalid value for NAME"                                         | Empty, or over 4096 characters                                                              |
| Import says too large                                                      | The file is over 100,000 bytes, so it is not treated as a `.env` file                       |
| A job says "Needs you: Platform login and the uploader are not built yet…" | Expected in v0.4.1. Post by hand                                                            |
| A job says "StreamHub stopped while sending this…"                         | StreamHub closed mid-send. Check the platform before trying again                           |
| A job says "StreamHub was not running in time, so this was not posted."    | Missed (over 6 h late)                                                                      |
| "Too late to hand this to the platform to schedule. Pick a later time."    | Due in under 10 minutes; choose a later time                                                |
| Plan saved but no job appears                                              | The time is empty or in the past                                                            |
| Duplicate jobs after editing                                               | Opening a plan and saving creates a new plan; delete the old one                            |
| Window gone but app running                                                | Closing hides it; use the tray icon                                                         |
| Posts do not go out after reboot                                           | StreamHub starts only after you sign in and only if start with Windows is on                |
| Tonight/Calendar/Activity show things you never did                        | Sample data; see section 2                                                                  |

**To report a problem:** run `StreamHub-SelfCheck.bat` (runs the installed app with `--selftest`; the `.bat` is unverified on a real PC), then send the `StreamHub-selfcheck-*.txt` report, what you did and the exact text on screen. Never send `secrets.json`, `.env`, keys, tokens or passwords. Full steps: [CLIENT.md](CLIENT.md) sections 5 and 6.

If the app misbehaves, tell the team the exact text on screen; a bug report address beyond the GitHub repository is **unverified**.

## 14. FAQ

**Does it post my video to YouTube?** No, not in v0.4.1. Uploader code exists unreleased, without a screen and unverified against real Google. The same holds for Facebook Reels and Meta.

**Will it stream for me?** No. OBS streams; StreamHub never touches video.

**Does it set my stream title on Twitch/Kick at the prep time?** No. The Tonight text says so as a plan; nothing is wired.

**Can I leave the PC off at post time?** For the future native platforms the design is that the platform publishes (spec, decision 3), but nothing is uploaded in v0.4.1. For all others StreamHub must be running.

**Are my keys safe?** Encrypted with your Windows account; protects against other Windows users, not other programs you run. See section 6.

**Is the app signed?** No (unsigned installer).

**Will it update itself?** No, auto-update is not built (`TODO.md` item 9).

**What if I delete a plan?** Its jobs that are still Waiting become Cancelled.

**Why does Save plan accept a plan with Blocked messages?** The code only requires a title and a platform; the Blocked messages are advice. A plan with no video still creates jobs.

## 15. Glossary

- **Plan:** one saved set of Post videos details.
- **Job:** one plan on one platform, with a status.
- **Native schedule:** the platform publishes at the time itself.
- **StreamHub timer:** StreamHub has to be running at the time.
- **Tray:** the icons near the Windows clock.
- **DPAPI / safeStorage:** Windows-account encryption used for Accounts values.
- **OAuth:** "sign in with" flow; not built here yet.
- **Uploader:** the part of StreamHub that would send your video to a platform. Not built, which is why nothing is posted.
- **SHA256 checksum:** a long code that identifies a file exactly; if the downloaded file's code differs from the one in `SHA256SUMS`, do not run it.
- **userData:** the app's per-user data folder.
- **Sample data:** fixed demo content shown on some screens.
- **Unverified:** not confirmed by code, a test or an official page.

## 16. Screenshots

Files in `design/screenshots/` (mockups 01 to 07; real app 08, 09 and `post-videos-*`; status data in 7 to 9 is sample data). Names below are the files as they exist:

- [01-tonight.jpg](../design/screenshots/01-tonight.jpg)
- [02-calendar.jpg](../design/screenshots/02-calendar.jpg)
- [03-template.jpg](../design/screenshots/03-template.jpg)
- [04-accounts.jpg](../design/screenshots/04-accounts.jpg)
- [05-activity.jpg](../design/screenshots/05-activity.jpg)
- [06-tonight-narrow.jpg](../design/screenshots/06-tonight-narrow.jpg)
- [07-command-palette.jpg](../design/screenshots/07-command-palette.jpg)
- [08-app-accounts-setup.jpg](../design/screenshots/08-app-accounts-setup.jpg)
- [09-app-tonight.jpg](../design/screenshots/09-app-tonight.jpg)
- [post-videos-1-empty.jpg](../design/screenshots/post-videos-1-empty.jpg)
- [post-videos-2-filled.jpg](../design/screenshots/post-videos-2-filled.jpg)
- [post-videos-3-caption-override.jpg](../design/screenshots/post-videos-3-caption-override.jpg)
- [post-videos-4-preflight-warnings.jpg](../design/screenshots/post-videos-4-preflight-warnings.jpg)
- [post-videos-5-saved-plan.jpg](../design/screenshots/post-videos-5-saved-plan.jpg)
- [post-videos-6-narrow.jpg](../design/screenshots/post-videos-6-narrow.jpg)
- [post-videos-7-schedule-status.jpg](../design/screenshots/post-videos-7-schedule-status.jpg)
- [post-videos-8-needs-you-startup-off.jpg](../design/screenshots/post-videos-8-needs-you-startup-off.jpg)
- [post-videos-9-schedule-narrow.jpg](../design/screenshots/post-videos-9-schedule-narrow.jpg)

I did not open the images to describe them; the descriptions of 01 to 09 and 7 to 9 come from `design/README.md`.
