StreamHub v1 – quick overview

The problem
• Streaming daily on YouTube, Twitch, Kick and X means filling in the same title, description and thumbnail 4 times
• Every platform does scheduling differently

The idea
• One desktop app. You fill in one form, it sets up all 4 platforms
• You still stream from OBS. The app doesn't touch video, it only prepares the events and gives you the stream keys

What v1 does
• Daily template: title, description, thumbnail, category (with {date} and {weekday} in the title)
• Per-day override or skip a day
• Calendar showing the status of each platform for each day
• "Tonight" screen: countdown, checklist, stream keys ready to copy into OBS
• Activity log: if something fails, it says what happened and how to fix it

Platform by platform
• YouTube: full scheduling + thumbnail, via the official API
• Twitch: schedule + title + category. No thumbnail or description through the API
• Kick: title + category only. No scheduling in their API, so the app sets it up right before you go live (app must be open)
• X: needs an Enterprise API plan for scheduling. Until then, the app gives you copy-paste text and your key

Tech
• Desktop app with Electron (same tech as VS Code and Discord, open source). Chosen over Tauri because the daily scheduler needs to run reliably in the background
• Front end: React + Tailwind + shadcn/ui
• Logic in TypeScript, already built and tested (11 tests passing)
• Logins (OAuth) stored on your machine, .env import supported
• All open source, MIT licensed

Status
• Done: backend logic for all 4 platforms, 5 designed screens
• Next: build the real app and connect the logins
• Not in v1: pushing settings into OBS, auto-streaming to X without Enterprise

Decided
• Twitch affiliate: yes, so one-off scheduled streams work
• Electron for the desktop shell

Still open
• X Enterprise API access (for now X stays copy-paste)

Mockups: streamhub-mockups.zip
Repo: github.com/tiagohh/stream-hub
