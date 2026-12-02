"""Research scraper for StreamHub.

Collects public documentation pages and reports what they say about a few keywords
(schedule, RTMP, stream key, API, character limits...). It never logs in, never reads
cookies from your browser and obeys robots.txt. Output goes to scrapper/out/<target>/.

Usage:  py scrape.py                 (all targets in targets.json)
        py scrape.py rumble          (one target)
        py scrape.py --list
"""

from __future__ import annotations

import argparse
import json
import re
import sys
import time
from collections import deque
from dataclasses import dataclass, field
from pathlib import Path
from urllib import robotparser
from urllib.parse import urldefrag, urljoin, urlparse

import requests
from bs4 import BeautifulSoup

HERE = Path(__file__).parent
USER_AGENT = "StreamHub-research-scraper/0.1 (+https://github.com/tiagohh/stream-hub)"


@dataclass
class Target:
    name: str
    start_urls: list[str]
    keywords: list[str]
    # Only follow links whose URL or anchor text contains one of these (empty = follow all on the same host).
    follow_hints: list[str] = field(default_factory=list)
    max_pages: int = 40
    max_depth: int = 2


def load_targets(path: Path) -> dict[str, Target]:
    data = json.loads(path.read_text(encoding="utf-8"))
    return {t["name"]: Target(**t) for t in data["targets"]}


def extract(html: str, base_url: str) -> tuple[str, str, list[tuple[str, str]]]:
    soup = BeautifulSoup(html, "html.parser")
    for tag in soup(["script", "style", "noscript", "svg"]):
        tag.decompose()
    title = soup.title.get_text(strip=True) if soup.title else ""
    links = []
    for a in soup.find_all("a", href=True):
        url = urldefrag(urljoin(base_url, a["href"]))[0]
        if urlparse(url).scheme in ("http", "https"):
            links.append((url, a.get_text(" ", strip=True)))
    text = re.sub(r"\n\s*\n+", "\n\n", soup.get_text("\n", strip=True))
    return title, text, links


def keyword_hits(text: str, keywords: list[str], width: int = 160) -> list[dict]:
    hits = []
    for kw in keywords:
        for m in re.finditer(re.escape(kw), text, flags=re.IGNORECASE):
            s, e = max(0, m.start() - width), min(len(text), m.end() + width)
            hits.append({"keyword": kw, "context": " ".join(text[s:e].split())})
    return hits


def slug(url: str) -> str:
    p = urlparse(url)
    return re.sub(r"[^a-zA-Z0-9]+", "_", f"{p.netloc}{p.path}").strip("_")[:120] or "index"


class Crawler:
    def __init__(self, target: Target, out_dir: Path, delay: float = 1.5, session: requests.Session | None = None):
        self.t = target
        self.out = out_dir
        self.delay = delay
        self.s = session or requests.Session()
        self.s.headers["User-Agent"] = USER_AGENT
        self.robots: dict[str, robotparser.RobotFileParser | None] = {}
        self.log: list[dict] = []

    def allowed(self, url: str) -> bool:
        host = urlparse(url)
        key = f"{host.scheme}://{host.netloc}"
        if key not in self.robots:
            rp = robotparser.RobotFileParser()
            try:
                r = self.s.get(f"{key}/robots.txt", timeout=15)
                if r.status_code == 200:
                    rp.parse(r.text.splitlines())
                    self.robots[key] = rp
                else:
                    self.robots[key] = None  # no robots.txt: nothing disallowed
            except requests.RequestException as e:
                self.log.append({"url": f"{key}/robots.txt", "error": str(e)})
                # Unknown robots rules: do not crawl this host (fail closed).
                rp.disallow_all = True
                self.robots[key] = rp
        rp = self.robots[key]
        return True if rp is None else rp.can_fetch(USER_AGENT, url)

    def wanted(self, url: str, anchor: str, start_hosts: set[str]) -> bool:
        if urlparse(url).netloc not in start_hosts:
            return False
        if not self.t.follow_hints:
            return True
        hay = f"{url} {anchor}".lower()
        return any(h.lower() in hay for h in self.t.follow_hints)

    def run(self) -> dict:
        self.out.mkdir(parents=True, exist_ok=True)
        queue = deque((u, 0) for u in self.t.start_urls)
        seen: set[str] = set()
        start_hosts = {urlparse(u).netloc for u in self.t.start_urls}
        pages: list[dict] = []
        while queue and len(pages) < self.t.max_pages:
            url, depth = queue.popleft()
            if url in seen:
                continue
            seen.add(url)
            if not self.allowed(url):
                self.log.append({"url": url, "skipped": "blocked by robots.txt"})
                continue
            try:
                r = self.s.get(url, timeout=20)
            except requests.RequestException as e:
                self.log.append({"url": url, "error": str(e)})
                continue
            time.sleep(self.delay)
            if r.status_code != 200 or "html" not in r.headers.get("content-type", ""):
                self.log.append({"url": url, "status": r.status_code, "type": r.headers.get("content-type", "")})
                continue
            title, text, links = extract(r.text, url)
            name = slug(url)
            (self.out / f"{name}.html").write_text(r.text, encoding="utf-8")
            (self.out / f"{name}.txt").write_text(text, encoding="utf-8")
            hits = keyword_hits(text, self.t.keywords)
            pages.append({"url": url, "title": title, "status": r.status_code, "hits": hits})
            if depth < self.t.max_depth:
                for link, anchor in links:
                    if link not in seen and self.wanted(link, anchor, start_hosts):
                        queue.append((link, depth + 1))
        report = {"target": self.t.name, "pages": pages, "problems": self.log}
        (self.out / "report.json").write_text(json.dumps(report, indent=2, ensure_ascii=False), encoding="utf-8")
        (self.out / "report.md").write_text(render_md(report, self.t.keywords), encoding="utf-8")
        return report


def render_md(report: dict, keywords: list[str]) -> str:
    lines = [f"# Scrape report: {report['target']}", ""]
    lines.append(f"Pages fetched: {len(report['pages'])}. Problems: {len(report['problems'])}.")
    lines.append("")
    if not report["pages"]:
        lines += ["**Nothing was fetched. Nothing can be concluded from this run (do not treat it as 'not found').**", ""]
    for kw in keywords:
        rows = [(p["url"], h["context"]) for p in report["pages"] for h in p["hits"] if h["keyword"] == kw]
        lines.append(f"## `{kw}`: {len(rows)} hit(s)")
        for url, ctx in rows[:15]:
            lines += [f"- {url}", f"  > {ctx}"]
        lines.append("")
    if report["problems"]:
        lines.append("## Problems")
        lines += [f"- {json.dumps(p, ensure_ascii=False)}" for p in report["problems"]]
    return "\n".join(lines) + "\n"


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("names", nargs="*", help="target names (default: all)")
    ap.add_argument("--targets", type=Path, default=HERE / "targets.json")
    ap.add_argument("--out", type=Path, default=HERE / "out")
    ap.add_argument("--delay", type=float, default=1.5, help="seconds between requests")
    ap.add_argument("--list", action="store_true")
    args = ap.parse_args(argv)
    targets = load_targets(args.targets)
    if args.list:
        print("\n".join(targets))
        return 0
    names = args.names or list(targets)
    unknown = [n for n in names if n not in targets]
    if unknown:
        print(f"Unknown target(s): {unknown}. Available: {list(targets)}", file=sys.stderr)
        return 2
    rc = 0
    for n in names:
        rep = Crawler(targets[n], args.out / n, delay=args.delay).run()
        print(f"[{n}] pages={len(rep['pages'])} problems={len(rep['problems'])} -> {args.out / n / 'report.md'}")
        if not rep["pages"]:
            rc = 1
    return rc


if __name__ == "__main__":
    raise SystemExit(main())
