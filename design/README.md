# StreamHub design package

> **These are mockups; real screens may differ.** The running app (`packages/app`) is the truth; see `docs/GUIDE.md` for what each real screen does.

Open `tonight.html` in any browser (no build, no network). Use **Ctrl+K** for the command palette; resize the window to see the responsive layouts (full → icon rail → single column).

## Screens
| File | Purpose |
|---|---|
| `tonight.html` | Bento dashboard: countdown, go-live checklist, per-platform lanes, thumbnail, OBS keys |
| `calendar.html` | Platform × day status matrix with a per-day override drawer |
| `composer.html` | Daily template with a live per-platform preview |
| `accounts.html` | Connect flow, capability previews, X manual vs API, Rumble manual |
| `activity.html` | Event log with what / why / fix and recovery actions |
| `screenshots/` | JPEG exports of every screen (desktop, narrow, palette). `08` and `09` are shots of the real first-build app (Accounts setup with Coming-next markers, Tonight with the preview banner), not mockups |
| `screenshots/post-videos-*.jpg` | Nine shots of the real app: Post videos empty, filled, caption override, preflight warnings, saved plan, narrow window (1-6), and Schedule status with the unattended checklist (7), Needs you with start-with-Windows off (8), Schedule status narrow (9). Status data in 7-9 is sample data. Real-app screenshots, not HTML mockups; the screen plans only and sends nothing |

## Design decisions (from 2026 research)
- **Dark-first** with semantic tokens (`assets/app.css` `:root`), elevation via surface steps rather than shadows.
- **Bento layout** with a clear hierarchy: the hero answers "when and is it ready?" first.
- **Progressive disclosure**: summary lanes by default; details in a drawer or on demand.
- **Honest capability UI**: unsupported fields are struck-through chips with a reason, never hidden.
- **Errors state what happened, why, and the fix**, with the action inline (Reconnect, Retry).
- **Empty/setup states** are actions, not blank screens (connect flow, X choice).
- **Keyboard-first**: command palette and `G`+letter navigation hints.
- **Accessibility**: visible focus ring, AA-contrast text tokens, status never conveyed by color alone (icon + label), `prefers-reduced-motion` respected.

## Stack mapping for the product build
| Mockup piece | Implementation |
|---|---|
| Tokens in `app.css` | Tailwind theme / CSS variables |
| Cards, chips, buttons, drawer, palette | shadcn/ui (Radix) components; `cmdk` for the palette |
| Fonts | Geist or Inter (both OFL), self-hosted in the app bundle |
| Shell | Electron (main process runs the scheduler and core) |
| Data | `@streamhub/core` adapters (`runPlan`, `planForDate`) via TanStack Query |

Interactive behavior here is illustrative only; "Soon" badges mark features not built yet.
