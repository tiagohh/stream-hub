export default function Accounts() {
  return (
    <main className="page">
      <div className="page-h">
        <div className="grow">
          <div className="eyebrow">Setup · 2 of 5 connected</div>
          <h1>Connect your platforms</h1>
          <div className="sub">
            Each shows what you'll get before you connect. Tokens stay in your OS keychain.
          </div>
        </div>
      </div>
      <div className="steps">
        <div className="step done">
          <i>✓</i>Connect
        </div>
        <div className="step on">
          <i>2</i>Check keys
        </div>
        <div className="step">
          <i>3</i>Daily template
        </div>
      </div>
      <div className="progress" style={{ marginBottom: "18px" }}>
        <i style={{ width: "50%" }}></i>
      </div>

      <div className="bento">
        <section className="card c6">
          <div className="row">
            <div className="plat yt">YT</div>
            <div className="grow">
              <b>YouTube</b>
              <div className="hint">my-channel</div>
            </div>
            <span className="chip ok">
              <span className="dot"></span>Connected
            </span>
          </div>
          <div className="row" style={{ marginTop: "12px", flexWrap: "wrap", gap: "6px" }}>
            <span className="chip ok">Schedule</span>
            <span className="chip ok">Title</span>
            <span className="chip ok">Description</span>
            <span className="chip ok">Thumbnail</span>
            <span className="chip ok">Category</span>
          </div>
        </section>
        <section className="card c6">
          <div className="row">
            <div className="plat tw">TW</div>
            <div className="grow">
              <b>Twitch</b>
              <div className="hint">mychannel · weekly schedule</div>
            </div>
            <span className="chip ok">
              <span className="dot"></span>Connected
            </span>
          </div>
          <div className="row" style={{ marginTop: "12px", flexWrap: "wrap", gap: "6px" }}>
            <span className="chip ok">Schedule</span>
            <span className="chip ok">Title</span>
            <span className="chip ok">Category</span>
            <span className="chip off">Description</span>
            <span className="chip off">Thumbnail</span>
          </div>
        </section>
        <section className="card c6">
          <div className="row">
            <div className="plat kick">K</div>
            <div className="grow">
              <b>Kick</b>
              <div className="hint">Token expires in 2 days</div>
            </div>
            <span className="chip warn">Reconnect soon</span>
          </div>
          <div className="callout warn" style={{ marginTop: "12px" }}>
            <div>
              <b>Why this matters</b>If it expires, Kick's title won't update at 19:55. Reconnecting takes 10
              seconds.
            </div>
          </div>
          <div className="row" style={{ marginTop: "12px" }}>
            <button className="btn primary" data-toast="Opening Kick sign-in…">
              Reconnect Kick
            </button>
          </div>
        </section>
        <section className="card c6">
          <div className="row">
            <div className="plat x">X</div>
            <div className="grow">
              <b>X</b>
              <div className="hint">Choose how you'll use it</div>
            </div>
            <span className="chip">Not connected</span>
          </div>
          <div className="two" style={{ marginTop: "12px" }}>
            <div className="callout">
              <div>
                <b>Manual assist</b>
                <span className="hint">Free. We copy the text; you post it. Takes ~10 s a day.</span>
              </div>
            </div>
            <div className="callout">
              <div>
                <b>API</b>
                <span className="hint">API scheduling: access requirements not confirmed yet.</span>
              </div>
            </div>
          </div>
          <div className="row" style={{ marginTop: "12px" }}>
            <button className="btn primary" data-toast="Manual assist on">
              Use manual assist
            </button>
            <button className="btn ghost">I have API access</button>
          </div>
          <label>Persistent X stream key</label>
          <div className="key">
            <span className="grow">••••••••••••••••</span>
            <button className="btn sm">Reveal</button>
          </div>
        </section>
        <section className="card c6">
          <div className="row">
            <div className="plat rumble">RU</div>
            <div className="grow">
              <b>Rumble</b>
              <div className="hint">Manual assist only</div>
            </div>
            <span className="chip warn">Manual</span>
          </div>
          <div className="callout" style={{ marginTop: "12px" }}>
            <div>
              <b>Why manual</b>
              <span className="hint">
                No Rumble endpoint to create or schedule a stream was found (unverified). We copy the text;
                you schedule it on Rumble.
              </span>
            </div>
          </div>
          <label>Rumble server URL</label>
          <div className="key">
            <span className="grow">Paste from your Rumble dashboard</span>
          </div>
          <label>Rumble stream key</label>
          <div className="key">
            <span className="grow">••••••••••••••••</span>
            <button className="btn sm">Reveal</button>
          </div>
        </section>
        <section className="card c12">
          <div className="row">
            <div className="grow">
              <b>Import from .env</b>
              <div className="hint">
                Reads YT_ / TWITCH_ / KICK_ variables once and moves them to the keychain.
              </div>
            </div>
            <button className="btn">Choose file…</button>
          </div>
        </section>
      </div>
    </main>
  );
}
