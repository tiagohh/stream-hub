# StreamHub

Open-source desktop app to schedule and set up daily live streams on YouTube, Twitch, Kick and X from one form (title, description, thumbnail, category). You stream from OBS; StreamHub handles the scheduling and metadata.

Status: design phase. See `mockups/` for the UI and `mockups/README.md` for the planned stack.

| Platform | Approach |
|---|---|
| YouTube | Native scheduled broadcast, reusable stream key, thumbnail |
| Twitch | Weekly schedule segments, title/category applied before start |
| Kick | Title/category applied before start (no scheduling API) |
| X | Manual assist now; Livestream API needs an Enterprise plan |

Secrets go in `.env` (never committed) or the OS keychain.
