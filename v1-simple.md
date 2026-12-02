Hi! I'm looking for a developer for a Windows desktop app called StreamHub.

The problem: I go live every day on YouTube, Twitch, Kick and X, and each platform needs the same title, description, thumbnail and category entered by hand, in a different way. StreamHub does it once, from one form. I stream from OBS, so the app never touches video. It only prepares the events and shows the stream keys.

What v1 does:

- Daily template with placeholders in the title ({date}, {weekday})
- Change or skip any single day
- Calendar showing the status of each platform
- "Tonight" screen: countdown, checklist and stream keys to copy into OBS
- Activity log that explains errors in plain English

How each platform works:

- YouTube: full scheduling and thumbnail through the official API
- Twitch: schedule, title and category. The API has no thumbnail or description
- Kick: title and category only. No scheduling API, so the app applies it a few minutes before going live and must be open
- X: copy-paste text for now. Automatic scheduling needs a paid Enterprise API plan

Already built: the logic for all 4 platforms (tested), the app shell and 5 designed screens. Still needed: platform logins (OAuth), the background scheduler, wiring the remaining screens to real data, and the Windows installer.

Stack: Electron, React, TypeScript. Open source, MIT.

Repo: github.com/tiagohh/stream-hub (mockups are in the design folder)

If you're interested, please send your rough estimate, timeline and similar work you have done.
