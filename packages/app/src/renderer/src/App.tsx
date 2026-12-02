import { useEffect, useRef, useState } from "react";
import Tonight from "./pages/Tonight";
import Calendar from "./pages/Calendar";
import Composer from "./pages/Composer";
import Accounts from "./pages/Accounts";
import Activity from "./pages/Activity";
import PostVideos from "./pages/PostVideos";

const icons: Record<string, string> = {
  tonight:
    '<path d="M12 3v3M12 18v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M3 12h3M18 12h3"/><circle cx="12" cy="12" r="3.2"/>',
  calendar: '<rect x="3.5" y="5" width="17" height="15" rx="3"/><path d="M8 3v4M16 3v4M3.5 10h17"/>',
  composer: '<path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16z"/>',
  accounts:
    '<circle cx="9" cy="8" r="3.5"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6M17 11a3 3 0 1 0 0-6M21 20c0-2.6-1.6-4.8-4-5.6"/>',
  videos: '<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M10 9.5v5l4.5-2.5z"/>',
  activity: '<path d="M3 12h4l3-8 4 16 3-8h4"/>',
};

const pages = {
  tonight: { label: "Tonight", key: "t", C: Tonight },
  calendar: { label: "Calendar", key: "c", C: Calendar },
  composer: { label: "Template", key: "e", C: Composer },
  videos: { label: "Post videos", key: "v", C: PostVideos },
  accounts: { label: "Accounts", key: "a", C: Accounts },
  activity: { label: "Activity", key: "l", C: Activity },
} as const;
type PageId = keyof typeof pages;
const ids = Object.keys(pages) as PageId[];

const commands = [
  "Schedule tonight everywhere",
  "Skip tomorrow",
  "Change tomorrow's title on all platforms",
  "Copy YouTube key",
  "Reconnect Kick",
  "Open X to schedule manually",
  "Open Rumble to schedule manually",
];

export default function App() {
  const [page, setPage] = useState<PageId>("tonight");
  const [palette, setPalette] = useState(false);
  const [toast, setToast] = useState("");
  const [savedCount, setSavedCount] = useState(0);
  const gPressed = useRef(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const Page = pages[page].C;

  useEffect(() => {
    let timer: number | undefined;
    const say = (msg: string) => {
      setToast(msg);
      window.clearTimeout(timer);
      timer = window.setTimeout(() => setToast(""), 1800);
    };
    const onClick = (e: MouseEvent) => {
      const t = (e.target as HTMLElement).closest<HTMLElement>("[data-toast]");
      if (t) say(t.dataset.toast!);
    };
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPalette(true);
        return;
      }
      if (e.key === "Escape") setPalette(false);
      const el = e.target as HTMLElement;
      if (["INPUT", "TEXTAREA"].includes(el.tagName)) return;
      if (gPressed.current) {
        const hit = ids.find((id) => pages[id].key === e.key.toLowerCase());
        if (hit) setPage(hit);
        gPressed.current = false;
      } else if (e.key.toLowerCase() === "g") {
        gPressed.current = true;
        window.setTimeout(() => (gPressed.current = false), 900);
      }
    };
    document.addEventListener("click", onClick);
    addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("click", onClick);
      removeEventListener("keydown", onKey);
    };
  }, []);

  // Re-read when the user leaves the Accounts page so the sidebar count stays current.
  useEffect(() => {
    window.streamhub
      ?.secretsStatus()
      .then((s) => setSavedCount(Object.values(s).filter(Boolean).length))
      .catch(() => setSavedCount(0));
  }, [page]);

  useEffect(() => {
    if (palette) inputRef.current?.focus();
  }, [palette]);

  return (
    <>
      <aside className="sidebar">
        <div className="brand">
          <div className="logo">S</div>
          <span className="t">StreamHub</span>
        </div>
        <nav className="nav">
          {ids.map((id) => (
            <a
              key={id}
              href={`#${id}`}
              className={id === page ? "on" : ""}
              onClick={(e) => (e.preventDefault(), setPage(id))}
            >
              <svg viewBox="0 0 24 24" dangerouslySetInnerHTML={{ __html: icons[id] }} />
              <span className="t">{pages[id].label}</span>
              <span className="k">G {pages[id].key.toUpperCase()}</span>
            </a>
          ))}
        </nav>
        <div className="side-foot">
          <div className="obs-pill">
            <span className="dot" style={{ color: savedCount ? "var(--ok)" : "var(--faint)" }} />
            <span className="t">
              {savedCount} saved setting{savedCount === 1 ? "" : "s"}
            </span>
          </div>
          <div className="obs-pill">
            <span className="dot" style={{ color: "var(--faint)" }} />
            <span className="t">Stored on this PC only</span>
          </div>
        </div>
      </aside>
      <div className="content">
        <header className="topbar">
          <div className="crumb">
            StreamHub / <b>{pages[page].label}</b>
          </div>
          <div className="search" onClick={() => setPalette(true)}>
            <span>Search or run a command…</span>
            <kbd>Ctrl K</kbd>
          </div>
        </header>
        {page === "videos" ? <PostVideos onOpenAccounts={() => setPage("accounts")} /> : <Page />}
      </div>
      <div
        className={`overlay${palette ? " open" : ""}`}
        onClick={(e) => e.target === e.currentTarget && setPalette(false)}
      >
        <div className="palette">
          <input ref={inputRef} placeholder="Type a command…" />
          <div className="grp">
            <div className="eyebrow" style={{ padding: "6px 10px" }}>
              Suggested
            </div>
            {commands.map((c, i) => (
              <div key={c} className={`item${i === 0 ? " sel" : ""}`} data-toast={c}>
                {c}
                {i === 0 && <kbd style={{ marginLeft: "auto" }}>↵</kbd>}
              </div>
            ))}
          </div>
        </div>
      </div>
      <div className={`toast${toast ? " show" : ""}`}>{toast}</div>
    </>
  );
}
