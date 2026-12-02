import { PreviewBanner } from "../components";
export default function Activity() {
  return (
    <main className="page">
      <div className="page-h">
        <div className="grow">
          <div className="eyebrow">Last 7 days</div>
          <h1>Activity</h1>
          <div className="sub">What happened, why, and how to fix it.</div>
        </div>
        <span className="chip accent">All</span>
        <span className="chip">Errors</span>
        <span className="chip">YouTube</span>
        <span className="chip">Twitch</span>
        <span className="chip">Kick</span>
        <span className="chip">X</span>
        <span className="chip">Rumble</span>
      </div>
      <PreviewBanner what="Activity preview" />
      <section className="card pad0">
        <div className="day">Wednesday 2 Dec</div>
        <div className="ev">
          <span className="plat kick">K</span>
          <div className="grow">
            <div className="callout err">
              <div>
                <b>Kick title wasn't updated at 19:55</b>Kick rejected the saved token (401), so the title and
                category stayed as yesterday's. Reconnecting fixes it; then retry.
              </div>
            </div>
            <div className="row" style={{ marginTop: "10px" }}>
              <button className="btn primary sm" data-toast="Opening Kick sign-in…">
                Reconnect Kick
              </button>
              <button className="btn sm">Retry apply</button>
              <button className="btn sm ghost">Show details</button>
            </div>
          </div>
          <span className="mono" style={{ color: "var(--faint)" }}>
            19:55
          </span>
        </div>
        <div className="ev">
          <span className="plat tw">TW</span>
          <div className="grow">
            <b>Twitch title and category applied</b>
            <div className="chips row" style={{ marginTop: "6px" }}>
              <span className="chip ok">Title</span>
              <span className="chip ok">Category</span>
              <span className="chip ok">Tags</span>
            </div>
          </div>
          <span className="mono" style={{ color: "var(--faint)" }}>
            19:55
          </span>
        </div>
        <div className="ev">
          <span className="plat yt">YT</span>
          <div className="grow">
            <b>YouTube event created</b>
            <div className="hint">Thumbnail skipped: channel isn't verified for custom thumbnails.</div>
            <div className="chips row" style={{ marginTop: "6px" }}>
              <span className="chip ok">Title</span>
              <span className="chip ok">Schedule</span>
              <span className="chip warn">Thumbnail</span>
            </div>
          </div>
          <span className="mono" style={{ color: "var(--faint)" }}>
            06:00
          </span>
        </div>
        <div className="ev">
          <span className="plat x">X</span>
          <div className="grow">
            <b>X: manual assist</b>
            <div className="hint">You marked it done at 19:58.</div>
          </div>
          <span className="mono" style={{ color: "var(--faint)" }}>
            19:58
          </span>
        </div>
        <div className="ev">
          <span className="plat rumble">RU</span>
          <div className="grow">
            <b>Rumble: manual assist</b>
            <div className="hint">You marked it done at 19:59.</div>
          </div>
          <span className="mono" style={{ color: "var(--faint)" }}>
            19:59
          </span>
        </div>
        <div className="day">Tuesday 1 Dec</div>
        <div className="ev">
          <span className="plat yt">YT</span>
          <div className="grow">
            <b>All platforms ready before start</b>
            <div className="hint">5 of 5 · went live at 20:01</div>
          </div>
          <span className="mono" style={{ color: "var(--faint)" }}>
            20:01
          </span>
        </div>
      </section>
    </main>
  );
}
