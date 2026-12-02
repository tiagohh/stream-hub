# Project review

Review of the whole project against the role skills in `.github/skills` (code quality, Electron and general security, threat model, TypeScript, React and accessibility, testing, CI hardening, performance). The project is at an early stage, so most open items are features that are not built yet.

Fixed in this pass: second app instance created a window, navigation and permission guards, token store key validation, runner error text for non-Error throws, Twitch empty user list, CI action pinning and timeout, Dependabot, Vitest upgrade (removes a critical dev-only advisory), `.env.example`.

## Open items (ordered by priority)

### High (before the first real login)

1. **Validate config at the IPC boundary.** `config:save` and `config:load` in `packages/app/src/main/index.ts` accept any object. Add a zod schema in `packages/app/src/shared`, use `safeParse` in both handlers, fall back to defaults, and check the sender frame.
2. **Scheduler and sleep/wake.** Nothing uses `powerMonitor` yet. On `resume`, re-check overdue prep jobs; use `powerSaveBlocker` around the prep window. This is milestone M1.
3. **Token storage.** `EnvFileTokenStore` writes plaintext and is for development only. Add a `SafeStorageTokenStore` in the main process (encrypt, store in `userData`). Tokens must not live in `.env` in production.
4. **OAuth loopback + PKCE** (`core/oauth.ts`): S256 challenge, random `state`, one-shot server on `127.0.0.1`, timeout. Never ship client secrets in the app.
5. **Error text can leak response bodies.** `ApiError` puts up to 200 characters of the response into the message, which goes to the UI and later the Activity log. Keep the body in a separate field and redact.

### Medium

6. Parse API responses with small zod schemas instead of `JSON.parse` casts (`http.ts`, adapters).
7. Tighten the CSP in `index.html`: add `object-src 'none'`, `base-uri 'none'`, `form-action 'none'`; drop `style-src 'unsafe-inline'` once inline styles are gone.
8. Accessibility: command palette needs `role="dialog"`, focus trap and keyboard-operable rows; labels need `htmlFor`; errors need `aria-invalid` and text; toast needs `aria-live`.
9. Packaging (M6): electron-builder NSIS config, `.ico`, `appId`, `app.setAppUserModelId`, visible tray icon (the tray image is currently empty), Windows CI build.
10. Test gaps in core: 401 retry in `authedFetch`, `refreshingTokens` failure paths, adapter error paths, DST edges in `zonedToUtc`, `runPlan` per-adapter timeout.
11. Add a per-adapter timeout in `runPlan` so one hung platform cannot delay the others.

### Low

12. Split the 637 kB renderer bundle with `React.lazy` per page.
13. Calendar, Accounts and Activity show mockup data. Label or hide them until M4.
14. ESLint: add `no-restricted-imports` so the renderer cannot import the `@streamhub/core` root (Node-only code); consider `tseslint.configs.strict`.
15. Handle Windows shutdown (`session-end`) in addition to `before-quit`.

## Docs notes

- Tokens: the rule is "OS store (`safeStorage`) in production, `.env` for developer app IDs and dev only". Not implemented yet.
- `streamhub-mockups.zip` and `v1-simple.md` at the repo root are hand-off material for the designer and contractor.
- The reviewer's line numbers were not all reliable; each fixed item was verified in code first.
