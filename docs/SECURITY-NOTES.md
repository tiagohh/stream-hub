# Security notes: 13 findings, 12 fixed or partly fixed, 1 not fixed (unreleased, 2026-12-02)

Source: the uncommitted working tree. None of this is verified on a real Windows 11 PC or against real Google.

1. Secrets lookup now separates "store unavailable" from "value absent" (`packages/app/src/main/secrets.ts`).
2. Token names are blocked from copy and from `.env` import/export.
3. `uploads:save` validates its input and the picked video is bound to the pick (`packages/app/src/shared/uploads.ts`).
4. Video paths are re-validated before use, including UNC, device and alternate-data-stream paths (`videofile.ts`).
5. External URLs go through an allowlist (`external.ts`).
6. `trusted()` requires the main frame (`trust.ts`).
7. Log redaction (`logger.ts`).
8. `authedFetch` has a host guard (`packages/core/src/http.ts`).
9. Secrets IPC is typed (`packages/app/src/preload/index.ts`, `shared/secrets.ts`).
10. The self-test cipher is guarded.
11. CSP partly tightened; `style-src 'unsafe-inline'` remains (`renderer/index.html`).
12. Separate token store for the YouTube refresh token (ADR 0004).
13. Temp-file permissions: **not fixed**, handling is **unverified** (see `TODO.md`).

Items 12 and 13 are my reading of the brief's list; the exact numbering of the original findings is not in the code.

## Facebook (unreleased, unverified against real Meta)

Facebook gets the same controls as YouTube, and they apply: its Page token and Page ID sit in their own encrypted file `facebook-secrets.json`, blocked from copy and `.env` import/export; the `authedFetch` host guard limits where tokens go (`graph.facebook.com`, `rupload.facebook.com`); the sign-in URL is checked against a host allowlist before it opens; the renderer only sees status, never a token; errors never carry response bodies. Not covered: no PKCE (Meta support unknown, only `state`), and disconnect does not revoke at Meta (unverified).
