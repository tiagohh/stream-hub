export default function Composer() {
  return (
    <main className="page">
  <div className="page-h"><div className="grow"><div className="eyebrow">Applies to every stream</div><h1>Daily template</h1><div className="sub">Write once. The preview shows exactly what each platform will receive.</div></div>
    <button className="btn primary" data-toast="Template saved">Save template</button></div>
  <div className="two">
    <section className="card">
      <label style={{marginTop: '0'}}>Title pattern</label><input defaultValue="Dev Stream – {weekday} · {topic}" />
      <div className="hint">Variables: <kbd>{'{'}date{'}'}</kbd> <kbd>{'{'}weekday{'}'}</kbd> <kbd>{'{'}topic{'}'}</kbd></div>
      <label>Description</label><textarea defaultValue="Daily dev stream. Questions welcome in chat." />
      <div className="two" style={{marginTop: '0'}}><div><label>Start</label><input defaultValue="20:00" /></div><div><label>Duration</label><input defaultValue="2 h" /></div></div>
      <label>Days</label>
      <div className="row" style={{flexWrap: 'wrap'}}><span className="chip ok">Mon</span><span className="chip ok">Tue</span><span className="chip ok">Wed</span><span className="chip ok">Thu</span><span className="chip ok">Fri</span><span className="chip">Sat</span><span className="chip">Sun</span></div>
      <div className="sep"></div>
      <div className="row"><div className="grow"><b>Prep lead time</b><div className="hint">When Twitch and Kick receive the day's title.</div></div><div style={{width: '110px'}}><input defaultValue="5 min" /></div></div>
    </section>
    <section className="col">
      <div className="card"><div className="row"><div className="plat yt">YT</div><b className="grow">YouTube</b><span className="chip ok">Title 47/100</span></div>
        <div style={{marginTop: '12px', fontWeight: '600'}}>Dev Stream – Thursday · Building a stream scheduler</div><div className="hint">Daily dev stream. Questions welcome in chat.</div></div>
      <div className="card"><div className="row"><div className="plat tw">TW</div><b className="grow">Twitch</b><span className="chip ok">Title 47/140</span></div>
        <div style={{marginTop: '12px', fontWeight: '600'}}>Dev Stream – Thursday · Building a stream scheduler</div><div className="chips row" style={{marginTop: '8px'}}><span className="chip off">Description</span><span className="chip off">Thumbnail</span><span className="hint">Not offered by Twitch's API</span></div></div>
      <div className="card"><div className="row"><div className="plat kick">K</div><b className="grow">Kick</b><span className="chip">Title</span></div>
        <div style={{marginTop: '12px', fontWeight: '600'}}>Dev Stream – Thursday · Building a stream scheduler</div><div className="chips row" style={{marginTop: '8px'}}><span className="chip off">Description</span><span className="chip off">Thumbnail</span></div></div>
      <div className="card"><div className="row"><div className="plat x">X</div><b className="grow">X</b><span className="chip warn">Manual</span></div>
        <div style={{marginTop: '12px', fontWeight: '600'}}>Dev Stream – Thursday · Building a stream scheduler</div><div className="hint">Copied to your clipboard when it's time to post.</div></div>
    </section>
  </div>
</main>
  );
}
