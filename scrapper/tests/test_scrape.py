import json
import threading
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path

import pytest

import scrape

PAGES = {
    "/robots.txt": ("text/plain", "User-agent: *\nDisallow: /private\n"),
    "/": ("text/html", '<title>Home</title><a href="/live">Live streaming</a><a href="/private">Live private</a><a href="https://other.invalid/live">x</a>'),
    "/live": ("text/html", "<title>Live</title><script>var x='rtmp'</script><p>Set your Stream Key and server URL in OBS. You can schedule a stream.</p>"),
    "/private": ("text/html", "<title>Private</title><p>secret schedule</p>"),
}


class H(BaseHTTPRequestHandler):
    def do_GET(self):
        if self.path in PAGES:
            ct, body = PAGES[self.path]
            self.send_response(200)
            self.send_header("Content-Type", ct)
            self.end_headers()
            self.wfile.write(body.encode())
        else:
            self.send_response(404)
            self.end_headers()

    def log_message(self, *a):
        pass


@pytest.fixture()
def server():
    srv = HTTPServer(("127.0.0.1", 0), H)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    yield f"http://127.0.0.1:{srv.server_port}"
    srv.shutdown()


def target(url):
    return scrape.Target(name="t", start_urls=[url + "/"], keywords=["schedule", "stream key", "rtmp"], follow_hints=["live"])


def test_finds_keywords_ignores_script_text_and_respects_robots(server, tmp_path: Path):
    rep = scrape.Crawler(target(server), tmp_path, delay=0).run()
    urls = [p["url"] for p in rep["pages"]]
    assert f"{server}/live" in urls
    assert f"{server}/private" not in urls
    assert any(r.get("skipped") == "blocked by robots.txt" for r in rep["problems"])
    live = next(p for p in rep["pages"] if p["url"].endswith("/live"))
    kws = {h["keyword"] for h in live["hits"]}
    assert kws == {"schedule", "stream key"}  # "rtmp" only appears inside <script>, which is dropped
    assert "Nothing was fetched" not in (tmp_path / "report.md").read_text(encoding="utf-8")


def test_unreachable_host_reports_nothing_fetched_and_nonzero_exit(tmp_path: Path):
    cfg = tmp_path / "t.json"
    cfg.write_text(json.dumps({"targets": [{"name": "x", "start_urls": ["http://127.0.0.1:1/"], "keywords": ["a"]}]}))
    rc = scrape.main(["--targets", str(cfg), "--out", str(tmp_path / "o"), "--delay", "0"])
    assert rc == 1
    assert "Nothing was fetched" in (tmp_path / "o" / "x" / "report.md").read_text(encoding="utf-8")
