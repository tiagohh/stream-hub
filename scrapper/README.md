# scrapper

Research helper. It reads **public** documentation pages and writes a report of what they say about the keywords in `targets.json` (schedule, RTMP, stream key, character limits...). The report is evidence for `docs/RUMBLE.md` and the platform skill.

What it does not do: log in, use your browser cookies, bypass anything, or read private pages (such as your Rumble dashboard). It obeys `robots.txt` (and refuses a host whose robots.txt it cannot read), waits between requests and identifies itself with a User-Agent.

## Run it (on your Windows PC, where the internet is open)

1. Double-click `run.bat` (it creates a local `.venv`, installs `requests` and `beautifulsoup4`, then runs). `run.bat` is untested on Windows.
2. Or by hand: `py -m venv .venv`, `.venv\Scripts\pip install -r requirements.txt`, `.venv\Scripts\python scrape.py`.
3. Read `out\rumble\report.md` and `out\instagram-dm-limit\report.md`. Raw HTML and text of every page are next to them. `out/` is not committed.
4. Commit and push nothing from `out/`. Send the report text to the AI and it will update the docs with source URLs.

Targets `tiktok-posting` and `x-posting` read TikTok's Content Posting docs and X's pricing, post and media-upload docs. The URLs are from memory of the docs layout and are unverified; those sites may render with JavaScript, in which case the report shows few or no hits and the AI must be told that, not assume the facts are absent.

One target only: `scrape.py rumble`. List targets: `scrape.py --list`.

## Reading the report honestly

- "0 hits" with "Pages fetched: 0" means the run failed, not that the fact does not exist.
- A keyword hit is a lead, not a conclusion. The AI must open the cited page text before stating anything.
- Start URLs in `targets.json` come from sources we read (`rumble.support/en/help/how-to-use-rumble-s-live-stream-api` from the cocorum tutorial, `rumble.com/s/terms` from rum-live-alerts). The two roots are crawl starting points; whether they link to the answer is unknown.

## Tests

`cd scrapper`, then `.venv\Scripts\pip install pytest` and `.venv\Scripts\python -m pytest`. The tests use a local fake server only. They passed in the cloud environment (2 tests). The real targets could not be reached from there: DNS lookups for `rumble.com`, `rumble.support` and `help.instagram.com` fail.

## Terms of use

Rumble's terms were not opened (the site is unreachable from the cloud environment). A third-party author says they ban automated access without permission. Keep the scraper to a handful of public pages, run it rarely, and read `https://rumble.com/s/terms` yourself first.
