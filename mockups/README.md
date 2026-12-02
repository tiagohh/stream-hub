# StreamHub UI mockups

Open `2-today.html` in a browser (no build). Screens:

1. `1-accounts.html`: connect platforms, X manual mode, `.env` import
2. `2-today.html`: tonight's plan, per-platform status, OBS keys
3. `3-calendar.html`: month view, per-day overrides
4. `4-template.html`: daily template and per-platform settings
5. `5-log.html`: per-field results and errors

## Recommended UI stack (all MIT/Apache-2.0, verified on GitHub)

| Need | Pick | Why |
|---|---|---|
| Shell | Tauri 2 (Apache-2.0) | Small bundle, tray, updater, sidecar. Electron (MIT) is the all-TypeScript fallback. |
| UI library | React (MIT) + Vite | Largest ecosystem, easy to hire for and find examples. Svelte (MIT) is the lighter alternative. |
| Components | shadcn/ui + Tailwind (MIT) | Copy-in components, no lock-in, dark theme out of the box. |
| Server state | TanStack Query (MIT) | Status polling and retries. |
| App state | Zustand (MIT) | Small. |
| Forms/validation | react-hook-form + Zod (MIT) | Plan validation shared with the core library. |
| Calendar | FullCalendar core (MIT) | Month view and click-to-override. |
| Storage | SQLite via Tauri SQL plugin, or Drizzle (Apache-2.0) | Plans and results. |
| OAuth | tauri-plugin-oauth (Apache-2.0) | Localhost redirect capture. |
