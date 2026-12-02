export default function Tonight() {
  return (
    <main className="page">
  <div className="page-h">
    <div className="grow"><div className="eyebrow">Thursday · 3 Dec 2026</div><h1>Tonight's stream</h1><div className="sub">One plan, four platforms. Prep runs automatically at 19:55.</div></div>
    <button className="btn ghost" data-toast="Preview opened">Preview</button>
    <button className="btn primary" data-toast="Scheduling on 3 platforms…">Schedule everywhere <kbd>↵</kbd></button>
  </div>

  <div className="bento">
    <section className="card hero c7">
      <div className="eyebrow">Goes live in</div>
      <div className="count" style={{margin: '8px 0 14px'}}>03:42:10</div>
      <input className="title-edit" defaultValue="Dev Stream – Thursday · Building a stream scheduler" aria-label="Stream title" />
      <div className="row" style={{marginTop: '10px', flexWrap: 'wrap'}}>
        <span className="chip accent">20:00 – 22:00</span><span className="chip">Europe/Lisbon</span><span className="chip">Software &amp; Game Development</span><span className="chip">#dev #opensource</span>
      </div>
      <div className="sep"></div>
      <div className="row"><div className="grow"><div className="row" style={{justifyContent: 'space-between'}}><span className="muted" style={{color: 'var(--muted)'}}>Readiness</span><b>3 of 4 platforms</b></div><div className="progress" style={{marginTop: '8px'}}><i style={{width: '75%'}}></i></div></div></div>
    </section>

    <section className="card c5">
      <h3>Go-live checklist</h3>
      <ul className="tl" style={{marginTop: '8px'}}>
        <li className="ok"><span className="ic">✓</span><div>Accounts healthy<small>All tokens valid · refreshed 2 min ago</small></div></li>
        <li className="ok"><span className="ic">✓</span><div>YouTube event created<small>Thumbnail set · key bound</small></div></li>
        <li className="ok"><span className="ic">✓</span><div>Twitch weekly segment exists<small>Title applies at 19:55</small></div></li>
        <li className="wait"><span className="ic">…</span><div>Kick applies at 19:55<small>App must stay open (tray is fine)</small></div></li>
        <li className="need"><span className="ic">!</span><div>X needs you<small>Title copied · <a href="#" style={{color: 'var(--warn)', textDecoration: 'underline'}} data-toast="Opening X…">Open X</a></small></div></li>
      </ul>
    </section>

    <section className="card pad0 c8">
      <div className="row" style={{padding: '16px 18px'}}><h3 className="grow">Platforms</h3><span className="chip ok"><span className="dot"></span>3 ready</span><span className="chip warn">1 needs you</span></div>
      <div className="lane"><div className="plat yt">YT</div><div className="grow"><b>YouTube</b> <span className="chip accent">Native schedule</span>
        <div className="chips"><span className="chip ok">Title</span><span className="chip ok">Description</span><span className="chip ok">Thumbnail</span><span className="chip ok">Category</span></div></div>
        <span className="chip ok"><span className="dot"></span>Scheduled</span></div>
      <div className="lane"><div className="plat tw">TW</div><div className="grow"><b>Twitch</b> <span className="chip">Weekly segment + apply</span>
        <div className="chips"><span className="chip ok">Title</span><span className="chip ok">Category</span><span className="chip ok">Tags</span><span className="chip off" title="Not available via the Twitch API">Thumbnail</span></div></div>
        <span className="chip ok"><span className="dot"></span>Scheduled</span></div>
      <div className="lane"><div className="plat kick">K</div><div className="grow"><b>Kick</b> <span className="chip">Applies at start</span>
        <div className="chips"><span className="chip accent">Title · 19:55</span><span className="chip accent">Category · 19:55</span><span className="chip off" title="Not available via the Kick API">Description</span><span className="chip off">Thumbnail</span></div></div>
        <span className="chip accent"><span className="dot pulse"></span>Waiting</span></div>
      <div className="lane"><div className="plat x">X</div><div className="grow"><b>X</b> <span className="chip warn">Manual assist</span>
        <div className="chips"><span className="chip">Title ready to paste</span><span className="chip">Key saved</span></div></div>
        <button className="btn sm" data-toast="Copied title + description">Copy text</button><button className="btn sm primary" data-toast="Marked done">Mark done</button></div>
    </section>

    <section className="card c4">
      <h3>Thumbnail</h3>
      <div className="thumb" style={{marginTop: '12px'}}><span>Building a stream scheduler</span></div>
      <div className="row" style={{marginTop: '12px'}}><div className="thumb" style={{width: '96px', flex: 'none'}}></div><div className="grow hint">Still readable at 96px. YouTube only; other platforms use their own preview.</div></div>
      <div className="row" style={{marginTop: '12px'}}><button className="btn sm" data-toast="File picker">Replace</button><button className="btn sm ghost" data-toast="Yesterday's reused">Use yesterday's</button></div>
    </section>

    <section className="card c12">
      <div className="row"><h3 className="grow">OBS stream keys</h3><span className="chip">Never leave this device</span><span className="chip accent">Soon · push to OBS</span></div>
      <div className="bento" style={{marginTop: '12px', gap: '10px'}}>
        <div className="c4 key"><span className="plat yt" style={{width: '22px', height: '22px', fontSize: '10px'}}>YT</span><span className="grow">rtmp://a.rtmp.youtube.com/live2 · ••••••••</span><button className="btn sm" data-toast="YouTube key copied">Copy</button></div>
        <div className="c4 key"><span className="plat tw" style={{width: '22px', height: '22px', fontSize: '10px'}}>TW</span><span className="grow">live_••••••••••••</span><button className="btn sm" data-toast="Twitch key copied">Copy</button></div>
        <div className="c4 key"><span className="plat kick" style={{width: '22px', height: '22px', fontSize: '10px'}}>K</span><span className="grow">sk_••••••••••••</span><button className="btn sm" data-toast="Kick key copied">Copy</button></div>
      </div>
    </section>
  </div>
</main>
  );
}
