# StreamHub for clients

For people who just want to use the app. You do not need to install Node.js, Git or any developer tools. Developer scripts (`install.bat`, `start.bat`) are not for you.

Status honesty: nobody has yet used the installer on a real Windows 11 PC. Anything marked **unverified** below has not been confirmed on a real PC.

## 1. Install

1. Open https://github.com/tiagohh/stream-hub/releases/latest.
2. Under **Assets** download the installer (named `StreamHub.Setup.0.4.1.exe` on GitHub) and `SHA256SUMS`.
3. Check the download (section 2), then double-click the installer.
4. The installer is **unsigned**. Windows SmartScreen may warn you. The exact wording is **unverified**. If you checked the hash in section 2, choose **More info**, then **Run anyway**.
5. The installer lets you choose the folder and installs for your Windows user only (`packages/app/electron-builder.yml`: `oneClick: false`, `perMachine: false`). The exact screens are **unverified**.
6. Start StreamHub. The window opens on **Tonight**.

## 2. Check the download (hash)

In PowerShell, in the folder that holds the installer:

```powershell
Get-FileHash .\StreamHub.Setup.0.4.1.exe -Algorithm SHA256
```

Open `SHA256SUMS` in Notepad and compare the long code. Letter case does not matter, every character must match. The file name written inside `SHA256SUMS` is `StreamHub Setup 0.4.1.exe` (with spaces); compare the code only. If it differs, delete the file and do not run it. This catches a damaged or swapped download; it does not prove who made the file.

## 3. Update to a new release

1. **Back up your data first** (section 4): copy the whole data folder somewhere safe.
2. Download the new installer and check the hash.
3. Close StreamHub (right-click the tray icon near the clock, then Quit).
4. Run the new installer over the old one.

Whether your data is kept on update is **unverified**. Uninstalling does not delete data (`deleteAppDataOnUninstall: false`), and the data folder is separate from the install folder, so it should stay, but there is no upgrade test on a real PC. The repo does test that the current code can read files written by 0.4.1 (`packages/app/test/upgrade.test.ts`). There is no automatic update.

## 4. Where your data and log live

The data folder is Electron's per-user `userData` folder. Expected path: `%APPDATA%\StreamHub` (paste that into the File Explorer address bar). **Unverified on Windows.** The self-check (section 5) prints the location with `%APPDATA%` as a placeholder.

| File                        | Content                                           |
| --------------------------- | ------------------------------------------------- |
| `config.json`               | Template, prep lead, per-day titles               |
| `uploads.json`              | Saved Post videos plans (never the video path)    |
| `jobs.json`                 | One job per plan and platform                     |
| `secrets.json`              | Encrypted values from Accounts. **Never send it** |
| `streamhub.log`             | Problems the app logged (rotates at about 512 KB) |
| `StreamHub-selfcheck-*.txt` | Self-check reports (section 5)                    |

What the log may contain: the app writes a time, a short message and, for errors, the error text and its stack. This is written by the app code, which does not log tokens or keys on purpose, but nobody has audited every error text, so the claim "contains no secrets" is **unverified**. Error stacks can include file paths with your Windows user name. Read the log before you send it.

## 5. Run the self-check

The self-check tests the install on your PC and writes a plain-text report. It never reads your keys: `secrets.json` is only checked for existence and size, and the other files are only counted (number of keys), never copied.

1. Double-click `StreamHub-SelfCheck.bat`. It is in the project folder; the release page lists only the installer and `SHA256SUMS` (`windows-build.yml`), so ask your developer to send you the file. The `.bat` was never run on a real PC (**unverified**).
2. It looks for `StreamHub.exe` in `%LOCALAPPDATA%\Programs\StreamHub`. That default is **unverified**. If it cannot find it, drag your `StreamHub.exe` onto the `.bat` file.
3. Wait up to a minute. It shows the report and where it was saved: the data folder, and also your Desktop if Windows allows it (**unverified**).
4. Send the file `StreamHub-selfcheck-YYYYMMDD-HHMM.txt`. It states "no secrets included". It has no tokens, titles, video paths or file contents, and your user name is replaced by `%APPDATA%`-style placeholders.

Lines are `[PASS]`, `[WARN]` or `[FAIL]`. A WARN on a network line usually means the site was unreachable from your PC at that moment (firewall, VPN, offline).

## 6. Report a problem safely

Send: what you did, what you expected, what happened, the self-check report, and (after reading it) the last lines of `streamhub.log`.

Never send: `secrets.json`, `.env`, stream keys, passwords, client secrets, tokens, or screenshots of the Accounts screen with values showing.

## 7. What works today

| Works in 0.4.1                                                      | Not built yet                             |
| ------------------------------------------------------------------- | ----------------------------------------- |
| Daily template saved on your PC                                     | Platform login (Connect buttons)          |
| Accounts screen: encrypted storage of IDs, secrets, stream keys     | Real posting or uploading to any platform |
| Post videos planner and saved plans                                 | Calendar and Activity on real data        |
| Job list, start with Windows, tray, sleep guard, notifications      | Automatic updates                         |
| Unattended scheduler: a due job becomes **Needs you** with a reason | Signed installer (SmartScreen will warn)  |

Nothing is ever shown as Posted without a platform answer. In the released version nothing is sent to any platform; the unreleased YouTube and Facebook uploaders have not been tried against the real services. Windows 11 only. None of this has been run on a real Windows 11 PC yet (**unverified**).

## 8. Uninstall and delete your data

1. Windows **Settings > Apps > Installed apps > StreamHub > Uninstall** (exact menu wording unverified).
2. **Unreleased build only** (`packages/app/build/installer.nsh`, not run on Windows): the uninstaller asks "Also delete my StreamHub data?". The default button is **No** (keep). **Yes** deletes the `StreamHub` folder in `%APPDATA%`. A silent uninstall (`/S`) keeps your data unless `--delete-app-data` is passed (electron-builder's own switch, present in the generated script; behaviour unverified). An update does not ask.
3. Otherwise uninstalling keeps your data. To delete it by hand, close StreamHub, then delete the data folder from section 4.
4. The start-with-Windows entry may remain after uninstall (**unverified**; the code does not remove it). Self-check reports saved on your Desktop are not removed; delete them yourself.
5. Deleting `secrets.json` removes saved keys. You would enter them again.

YouTube (unreleased): the Accounts screen has Connect YouTube / Disconnect YouTube (status: Not connected, Connected, Secret store unavailable, Client ID missing). Disconnect is local only and does not revoke access at Google (not implemented; unverified), so also remove access in your Google account. The app reads `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` from the Accounts screen values. The YouTube login token is stored separately in `youtube-secrets.json`.

Facebook (unreleased, unverified): the Accounts screen has Connect Facebook / Disconnect Facebook. Status: Not connected, Connected, Secret store unavailable, App ID missing, Page not chosen, Could not check (with Retry check). Connect is disabled while the App ID is missing, the Page is not chosen, or secure storage is unavailable. You choose the Page by typing its Page ID in the box; there is no list. Disconnect removes StreamHub's saved Page login and Page ID on this PC only. It is not revoked at Meta (not implemented; unverified), so also remove access in your Facebook settings. The login is stored separately in `facebook-secrets.json`.

## 9. FAQ

**Is it safe to enter my keys?** They are encrypted with your Windows account (DPAPI via Electron `safeStorage`). That protects against other Windows users, not against other programs you run.

**Windows says "Windows protected your PC".** The installer is unsigned. Check the hash, then **More info > Run anyway**.

**The window is blank or shows an error page.** Close and reopen StreamHub. If it persists, run the self-check and send the report and the end of `streamhub.log`.

**Will it start with Windows?** There is an opt-in setting for it. It only takes effect in the installed app.

**Where is the full guide?** `docs/GUIDE.md` (every screen) and `docs/TUTORIAL.md` (walkthroughs).

## 10. Create your Google app (YouTube)

Decision (2026-12-02): you create the Google developer app for your own YouTube channel. StreamHub does not ship one. The YouTube Connect button is **unreleased**, there is no upload screen yet, and nothing has been tested against real Google (**unverified**).

What the code requires (read from the source):

- An OAuth client for a **desktop** application (installed-app flow with PKCE).
- Scope: `https://www.googleapis.com/auth/youtube.upload`.
- Redirect: loopback `http://127.0.0.1:<random port>/oauth/callback`, opened by StreamHub itself.
- Two values: `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`.

Steps (every Google Cloud Console detail below is **unverified - check against Google's current docs**; this environment could not open Google's pages):

1. Create a Google Cloud project. Unverified - check against Google's current docs: https://developers.google.com/youtube/registering_an_application (link itself unverified).
2. Enable the YouTube Data API v3 for that project. Unverified - same docs.
3. Configure the OAuth consent screen, add the `youtube.upload` scope and add your own Google account as a test user if the console asks. Whether this is required, and whether Google app verification or review applies, is unverified - check https://developers.google.com/youtube/v3/guides/authentication (unverified link).
4. Create an OAuth client ID of type **Desktop app**. Exact page and type names are unverified.
5. Copy the client ID and secret into StreamHub: on the Accounts screen as `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`. Developers running from a checkout use `.env` instead; `.env` is never committed. Never paste these values into chats, issues or screenshots.
6. Quotas and upload limits: unverified - check https://developers.google.com/youtube/v3/determine_quota_cost (unverified link).
7. After the YouTube screen ships, we run one real test upload together.

## 11. Create your Meta app (Facebook)

Decision (2026-12-02): you create the Meta developer app and the Facebook Page. The Page is used for Facebook, and later for Instagram. Facebook posting is **unreleased**: the Accounts screen has a Connect Facebook button, but nothing has been tested against real Meta (**unverified**; the tests use a mocked network).

What you provide: an **app ID**, an **app secret** (it may be optional; unverified) and the **Page ID**, entered on StreamHub's Accounts screen as `META_APP_ID`, `META_APP_SECRET` and `META_PAGE_ID` (developer checkouts use `.env`). You choose the Page by **typing its Page ID**; there is no list of your Pages. Never paste these values into chats, issues or screenshots.

Steps (every Meta console detail below is **unverified - check Meta's current docs**; this environment could not open Meta's pages):

1. Create a Meta developer account and an app. Unverified - check https://developers.facebook.com/docs/ (link itself unverified).
2. Create a Facebook Page you control. Unverified - check Meta's help pages.
3. Permissions: the research sample lists `pages_read_engagement`, `pages_show_list` and `pages_manage_posts`. This is only as listed in the research sample; whether they are the right ones is unverified - check Meta's current docs.
4. App review and Advanced Access: whether they apply to posting to your own Page is unverified - check Meta's current docs.
5. Token lifetime and renewal: unverified - check Meta's current docs.
6. Copy the app ID, app secret and Page ID into the Facebook card on the Accounts screen, then press **Connect Facebook**. Meta may not accept StreamHub's sign-in on this PC (unverified).
7. Facebook Reels are scheduled: a Reel is sent ahead of time and Facebook publishes it at the due time. The 10-minute minimum lead is unverified.
8. We run one real test upload together.
