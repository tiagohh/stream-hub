# StreamHub tutorials (v0.4.1)

Client install guide: [CLIENT.md](CLIENT.md). Four short walkthroughs. Background and every screen: [GUIDE.md](GUIDE.md). Rule of this file: only what the code or a repo document states. Anything else says **unverified**.

**Read this first:** in v0.4.1 StreamHub does **not** upload or post anything to any platform. There is no platform login and no uploader. Walkthroughs B and C therefore show you how to plan and how a due job behaves today; they do not publish your video.

Contents: [A. Install and first launch](#a-install-and-first-launch) · [B. Plan one video for several platforms](#b-plan-one-video-for-several-platforms) · [C. Leave the PC unattended and check next morning](#c-leave-the-pc-unattended-and-check-the-next-morning) · [D. Get platform developer credentials](#d-get-platform-developer-credentials)

---

## A. Install and first launch

1. Open this address in your browser:
   ```
   https://github.com/tiagohh/stream-hub/releases/latest
   ```
2. Under **Assets** download `StreamHub.Setup.0.4.1.exe` (name as listed on GitHub for v0.4.1) and `SHA256SUMS` (the checksum list used in step 3).
3. Check the file first. In PowerShell, in the folder with the download, run `Get-FileHash .\StreamHub.Setup.0.4.1.exe -Algorithm SHA256`. Open `SHA256SUMS` in Notepad and compare the long code (capital or small letters do not matter; the file name written there has spaces, so compare the code only). If it differs, delete the file and do not run it. The command is the one the build uses (`.github/workflows/windows-build.yml:41`).
4. Double-click the downloaded `.exe`. The installer is **unsigned**: Windows may show a warning. The exact words are **unverified**. If the code did not match or you do not trust the file, stop and ask the team.
5. Follow the installer. It lets you pick the install folder and installs for your Windows user only. The exact screens are **unverified** (not yet tried on a real Windows 11 PC).
6. Start StreamHub. Where the Start menu entry appears is **unverified**.
7. The window opens on **Tonight**. A yellow banner says "Coming next: Platform status is a preview". That is true: most of that screen is sample data (see GUIDE section 5.1).
8. Open **Template** (left menu). Check **Title pattern**, **Topic**, **Description**, **Start**, **Duration**, **Days**, **Prep lead time**. Press **Save template**. Wait for the green "Template saved".
9. Go back to **Tonight**. The countdown, title and time now follow your template. Editing the **Stream title** box there changes that one day only.
10. Close the window with X. StreamHub keeps running in the tray (near the clock). Click the tray icon to reopen it.
11. To remove the app: uninstall it from Windows. Your saved data stays (`deleteAppDataOnUninstall: false`). In the unreleased build the uninstaller asks whether to delete it (default No; see `docs/CLIENT.md` section 8).
12. **To update later:** back up the data folder first (see [CLIENT.md](CLIENT.md) section 4), close StreamHub from the tray (**Quit**), download the new installer from the same releases page, check its hash as in step 3 and run it. Whether your data survives an update is **unverified**; there is no automatic update.
13. **If something goes wrong:** the app writes problems to `streamhub.log` in its data folder. Double-click `StreamHub-SelfCheck.bat` (ask your developer for it; unverified on a real PC), then send the `StreamHub-selfcheck-*.txt` report. Do not send `secrets.json`, keys or tokens. Details: [CLIENT.md](CLIENT.md).

Done when: Tonight shows your title and a countdown.

## B. Plan one video for several platforms

You need: a finished video file (mp4, mov, m4v, webm, mkv or avi).

1. Open **Post videos** (menu, or press `G` then `V`).
2. Click **Choose video** and pick the file. The name and size appear under **Video**. Only the name and size are saved, never the file's location.
3. **Shared title**: type the title.
4. **Description**: type it.
5. **Tags (comma separated)**: for example `dev, opensource`.
6. **Publish at (this PC's time zone)**: pick a date and time **in the future**. Use at least about 10 minutes ahead (a platform-scheduled job due in under 10 minutes becomes Missed).
7. Under **Send to** tick the platforms: YouTube, TikTok, Facebook, Instagram, X. Chips show who schedules it: "Platform schedules it" (YouTube, Facebook) or "StreamHub timer" (TikTok, Instagram, X).
8. If YouTube is ticked choose **Video** or **Short** (YouTube's vertical short-video format) (Short rules are unverified; the screen warns).
9. Read each platform card on the right.
   - Instagram, TikTok, X: edit **Caption**, or click **Fill from title, description and tags** to build it from your fields. X is reported as limited to 280 characters, TikTok and Instagram 2200 (reported, not confirmed).
   - YouTube, Facebook: optionally edit **Title** for that platform.
   - Fix every line that starts with **Blocked:**. The app lets you save anyway, but you should not.
10. Press **Save plan**. "Plan saved on this PC" appears and the plan is listed under **Saved plans**.
11. Scroll to **Schedule status**. You see one line per platform with the due time.
    - Instagram, TikTok, X: **Waiting**.
    - YouTube, Facebook: right away **Needs you** in the released build (reason: platform login and uploader not built), because the app tries to hand the video over immediately. In the unreleased tree the reason is also **Needs you** when the platform is not connected or the video file is missing.
12. To change something: **Open** the plan, edit, **Save plan**, then **Delete** the old plan (Save adds a new plan).
13. Nothing was posted. In v0.4.1 you publish the video yourself on each platform.

## C. Leave the PC unattended and check the next morning

What this can do in v0.4.1: keep StreamHub running so Instagram, TikTok and X jobs reach their due time and turn into **Needs you** with a Windows notification. It cannot post. Use this to learn the flow.

Before you leave:

1. Do walkthrough B with a time a few hours ahead and Instagram, TikTok or X ticked.
2. In **Schedule status**, find "Ready to run unattended". If the first line shows ✕, click **Turn on** until it shows ✓. If it says Windows has the entry disabled, open Task Manager, **Startup** tab, and enable StreamHub (the message names these two places).
3. Leave StreamHub running; closing the window is fine (it hides to the tray).
4. Do **not** use the tray **Quit**. If you do, a box "Posts are waiting" asks; choose **Keep running**.
5. Stay signed in to Windows. Plug the PC in. Do not put it to sleep, shut it down or close the laptop lid yourself; those are **not covered**. A restart before you sign in is also not covered.
6. Windows 11 behaviour of the sleep guard is **unverified**.

Next morning:

1. Click the tray icon (or start StreamHub) and open **Post videos**.
2. Read **Schedule status**:
   - **Needs you** with "Platform login and the uploader are not built yet, so StreamHub could not send this post." means StreamHub ran on time and handed the job to you. Post it by hand.
   - **Missed** means StreamHub was not running in time (over 6 hours late) or it was due in under 10 minutes when picked up.
   - **Waiting** still means the due time has not come.
   - **Needs you** with "StreamHub stopped while sending this…" means it closed mid-send; check the platform first.
3. A Windows notification "StreamHub needs you" may have appeared. Whether it shows under Focus Assist is **unverified**.
4. Meaning of every word: GUIDE section 9.

## D. Get platform developer credentials

Only what the repo already documents is given. Menu names are **not** invented: use what each website shows. You can skip this part for now: StreamHub does not use any of these values to log in yet (Accounts marks them "Used when login arrives"; the unreleased YouTube Connect button on Accounts is the first to use the Google ones). To create the Google app, see [CLIENT.md section 10, Create your Google app](CLIENT.md#10-create-your-google-app-youtube). Fields exist only for Google, Meta (Facebook), Twitch, Kick, X key and Rumble; **there are no fields for TikTok or Instagram**.

### Where to paste values

1. Open **Accounts**.
2. Find the platform card. Click in the field, paste, press **Save**. The chip changes to "Saved".
3. To use a `.env` file instead: **Import from .env** > **Choose file…**.
4. Never post these values in chat or issues.

### YouTube (Google)

Sources: Accounts card, `hey_dude.md` section 9.

1. Create a Google Cloud project, enable YouTube Data API v3, and create an OAuth client of type Desktop app (`hey_dude.md` section 9). The exact console menu names are **unverified**.
2. Copy the client ID and client secret into **Google client ID** and **Google client secret**.
3. Google may require app verification, and how long it takes is **unverified**. Start early.

### Twitch

1. Register an application on dev.twitch.tv (`hey_dude.md`). The console steps could not be opened by the team: **unverified**.
2. Copy client ID and secret into **Twitch client ID** and **Twitch client secret**.
3. Whether the API needs Affiliate or Partner: **unverified** (you stated you are an Affiliate).

### Kick

Source: KickDevDocs `kick-apps-setup.md`, as printed on the Accounts card.

1. Turn on two-factor authentication in your Kick account settings.
2. Open Account Settings, then the **Developer** tab (direct link: https://kick.com/settings/developer).
3. Create an app. Kick gives you a client ID, a client secret and a redirect URL that you choose.
4. Paste into **Kick client ID** and **Kick client secret**. Whether the secret is acceptable is an open decision (`docs/STATUS.md`).

### X

1. For the stream key: copy it from where X shows it. Where that is: **unverified**. Paste into **X stream key**.
2. X API access and tier for posting video: **unverified** (`docs/research/uploads-tiktok-x.md`). Check your X developer portal. A redirect address for desktop login must be registered there; the rule for it is **unverified**.

### Rumble

1. In your Rumble account find the stream server URL and the stream key (`docs/RUMBLE.md`; Rumble's own docs could not be opened: **unverified**).
2. Paste into **Rumble server URL** and **Rumble stream key**.

### Facebook (Meta), unreleased

Steps are in [CLIENT.md section 11](CLIENT.md#11-create-your-meta-app-facebook). Paste **Meta App ID**, **Meta App secret** (may be optional; unverified) and **Facebook Page ID** into the Facebook card on Accounts, then press **Connect Facebook**. You choose the Page by typing its Page ID; there is no list. Not tested against real Meta; Meta's console steps, permissions and app review are all **unverified**.

### TikTok, Instagram

Not in Accounts, and `docs/research` gives no sign-up steps for them, so none are given here.

- TikTok: public posting needs TikTok's app audit; until then posts are private or a draft. Reports say own-account tools are rejected. All **unverified** (secondary sources; official pages unreachable). A redirect address must be registered in the TikTok developer portal; wildcard-port support is **unverified**.
- Instagram: App Review and access levels are listed in `docs/research/uploads-youtube-facebook-instagram.md` as **unverified**.

See also: `docs/research/uploads-youtube-facebook-instagram.md`, `docs/research/uploads-tiktok-x.md`, `TODO.md` items 14 to 17.
