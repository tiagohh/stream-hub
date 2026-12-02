# ADR 0004: Separate token namespace for YouTube

Status: proposed (2026-12-02, unreleased). Builds on ADR 0001 and ADR 0003.

## Context

OAuth tokens must not be readable or editable through the settings screens that handle developer IDs and stream keys.

## Decision

- The YouTube refresh token (`YOUTUBE_REFRESH_TOKEN`) lives in its own encrypted file, `youtube-secrets.json`, in a second `SecretStore` instance (`packages/app/src/main/index.ts`).
- Each store has a name allowlist, so settings and tokens cannot read each other's entries (`secrets.ts`). A test checks that `GOOGLE_CLIENT_ID` is rejected by the token store.
- Token names are excluded from copy and `.env` handling.
- Only the refresh token is stored; access tokens stay in memory.

## Consequences

Two encrypted files. Disconnecting clears one entry without touching saved IDs. Revoking at Google is not implemented (unverified need).
