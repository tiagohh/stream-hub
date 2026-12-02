# ADR 0001: Where settings and secrets live in the packaged app

Status: accepted for the first build (2026-12-02). Roles applied: architect (options), security (storage), PM (scope), UX (guided screen).

## Problem

The installed `.exe` has no repo and no `.env`. It still needs three kinds of data: the daily template (not secret), developer app IDs/secrets and stream keys (secret), and later login tokens (secret).

## Options

| Option                                         | Verdict                                                                                                      |
| ---------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| Ship a `.env` inside the installer             | Rejected. Anyone with the installer reads the secrets, and the repo is public.                               |
| Plain JSON next to the app                     | Rejected. Secrets readable by any program, and the install folder may be read-only.                          |
| Encrypted file in the user profile + UI screen | **Chosen.** Windows DPAPI through Electron `safeStorage` (async API). The user fills values once in the app. |
| Windows Credential Manager (native module)     | Not chosen: needs a native dependency; no benefit over DPAPI here (unverified comparison).                   |

## Decision

- `config.json` in the Electron `userData` folder: template and overrides. Not secret. Already existed.
- `secrets.json` in `userData`: one base64 ciphertext per allowlisted name (`packages/app/src/shared/secrets.ts`). The names equal the `.env.example` variable names so a `.env` can be imported once.
- The renderer can only ask "which names are set", save, clear, copy and import. It never receives a stored value. Copy happens in the main process and the clipboard is cleared after 30 s if unchanged.
- Saving is refused when `safeStorage` is unavailable; nothing is ever written in plain text.
- Fields that nothing reads yet (login) are labelled **Coming next** in the UI.
- `.env` stays a developer convenience only; the installed app does not read it.

## Limits (stated, not guessed)

- DPAPI protects against other Windows users, not other programs running as the same user (Electron `safe-storage.md`).
- Behaviour on a real Windows 11 PC is untested: the CI smoke test installs and launches the app but cannot type into it.
- The location of the `userData` folder on Windows is not verified in this repo; check it on first run.
