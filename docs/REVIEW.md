# Project review

Review of the whole project against the role skills in `.github/skills` (code quality, Electron and general security, threat model, TypeScript, React and accessibility, testing, CI hardening, performance). The project is at an early stage, so most open items are features that are not built yet.

Fixed in this pass: second app instance created a window and registered a handler (now only registered when the lock is held), `will-navigate` guard (uses `details.url` and an exact origin match, per Electron `web-contents.md`), permission request and check handlers (both required, per `session.md`), `safeStorage` status now uses the async API (the sync one is deprecated and removed in Electron 46), token store key validation, runner error text for non-Error throws, Twitch empty user list, CI action pinning and timeout, Dependabot, Vitest upgrade (removes a critical dev-only advisory), `.env.example`. The main-process changes are type-checked and linted but have not been run on Windows.

## Open items (ordered by priority)

### High (before the first real login)

1. **(Done in the 0.3.0 robustness pass: `configProblem` in `packages/app/src/shared/config.ts`, `trusted()` sender check; the original text follows.) Validate config at the IPC boundary.** `config:save` and `config:load` in `packages/app/src/main/index.ts` accept any object. Add a zod schema in `packages/app/src/shared`, use `safeParse` in both handlers, fall back to defaults, and check the sender frame.
2. **Scheduler and sleep/wake.** Nothing uses `powerMonitor` yet. On `resume`, re-check overdue prep jobs; use `powerSaveBlocker` around the prep window. This is milestone M1.
3. **Token storage.** `EnvFileTokenStore` writes plaintext and is for development only. Add a `SafeStorageTokenStore` in the main process (encrypt, store in `userData`). Tokens must not live in `.env` in production.
4. **OAuth loopback + PKCE** (`core/oauth.ts`): S256 challenge, random `state`, one-shot server on `127.0.0.1`, timeout. Never ship client secrets in the app.
5. **Error text can leak response bodies.** `ApiError` puts up to 200 characters of the response into the message, which goes to the UI and later the Activity log. Keep the body in a separate field and redact.

### Medium

6. Parse API responses with small zod schemas instead of `JSON.parse` casts (`http.ts`, adapters).
7. **(Mostly done: `index.html` now has `object-src 'none'`, `base-uri 'none'`, `form-action 'none'`, `frame-src 'none'`; `style-src 'unsafe-inline'` remains.)** Tighten the CSP in `index.html`: add `object-src 'none'`, `base-uri 'none'`, `form-action 'none'`; drop `style-src 'unsafe-inline'` once inline styles are gone.
8. Accessibility: command palette needs `role="dialog"`, focus trap and keyboard-operable rows; labels need `htmlFor`; errors need `aria-invalid` and text; toast needs `aria-live`.
9. Packaging (M6): electron-builder NSIS config, `.ico`, `appId`, `app.setAppUserModelId`, visible tray icon (the tray image is currently empty), Windows CI build.
10. Test gaps in core: 401 retry in `authedFetch`, `refreshingTokens` failure paths, adapter error paths, DST edges in `zonedToUtc`, `runPlan` per-adapter timeout.
11. Add a per-adapter timeout in `runPlan` so one hung platform cannot delay the others.

### Low

12. Split the 637 kB renderer bundle with `React.lazy` per page.
13. Calendar and Activity (and the status parts of Tonight) show sample data under a Coming-next banner; Accounts is now a real screen.
14. ESLint: add `no-restricted-imports` so the renderer cannot import the `@streamhub/core` root (Node-only code); consider `tseslint.configs.strict`.
15. Handle Windows shutdown: `before-quit` is not emitted there (Electron `app.md`); use the BrowserWindow `session-end` event (`browser-window.md`).
16. Tray icon: `nativeImage.createEmpty()` is not usable on Windows (Electron source `native_image.cc`, `notify_icon.cc`). Needs a real icon asset; the format and the on-screen result on Windows 11 are unverified.
17. Kick token refresh requires `client_secret` (KickDevDocs), which conflicts with "no secrets in the app". Needs a user decision.
18. Imported skills with known mismatches for this repo: see `docs/SKILL_NOTES.md`.

## Docs notes

- Secrets: developer app IDs, secrets and stream keys are stored encrypted (DPAPI via `safeStorage`, async API) in `secrets.json` in the app data folder; see `docs/adr/0001-config-and-secrets.md`. Login tokens are not stored yet. Video plans go to a separate non-secret `uploads.json` (`docs/adr/0003-uploads-config-separation.md`); the 0.3.0 Post videos screen is a planner only.
- `streamhub-mockups.zip` at the repo root is hand-off material for the designer and contractor (`v1-simple.md` was deleted by the owner on GitHub).
- The reviewer's line numbers were not all reliable; each fixed item was verified in code first.
