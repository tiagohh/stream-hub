import { PreviewBanner } from "../components";
export default function Calendar() {
  return (
    <main className="page">
      <div className="page-h">
        <div className="grow">
          <div className="eyebrow">Week 49 · 30 Nov – 6 Dec</div>
          <h1>Calendar</h1>
          <div className="sub">Every platform for every day at a glance. Select a day to change it.</div>
        </div>
        <button className="btn ghost">‹</button>
        <button className="btn ghost">This week</button>
        <button className="btn ghost">›</button>
      </div>
      <PreviewBanner what="Calendar preview" />
      <div className="split">
        <section className="card">
          <div className="matrix">
            <div></div>
            <div className="hd">Mon 30</div>
            <div className="hd">Tue 1</div>
            <div className="hd">Wed 2</div>
            <div className="hd today">Thu 3</div>
            <div className="hd">Fri 4</div>
            <div className="hd">Sat 5</div>
            <div className="hd">Sun 6</div>
            <div className="lbl">
              <span className="plat yt" style={{ width: "22px", height: "22px", fontSize: "10px" }}>
                YT
              </span>
              <span>YouTube</span>
            </div>
            <div className="cell ok">✓</div>
            <div className="cell ok">✓</div>
            <div className="cell ok">✓</div>
            <div className="cell ok sel">✓</div>
            <div className="cell wait">◔</div>
            <div className="cell skip">off</div>
            <div className="cell skip">off</div>
            <div className="lbl">
              <span className="plat tw" style={{ width: "22px", height: "22px", fontSize: "10px" }}>
                TW
              </span>
              <span>Twitch</span>
            </div>
            <div className="cell ok">✓</div>
            <div className="cell ok">✓</div>
            <div className="cell ok">✓</div>
            <div className="cell ok">✓</div>
            <div className="cell ok">✓</div>
            <div className="cell skip">off</div>
            <div className="cell skip">off</div>
            <div className="lbl">
              <span className="plat kick" style={{ width: "22px", height: "22px", fontSize: "10px" }}>
                K
              </span>
              <span>Kick</span>
            </div>
            <div className="cell ok">✓</div>
            <div className="cell ok">✓</div>
            <div className="cell ok">✓</div>
            <div className="cell wait">◔</div>
            <div className="cell wait">◔</div>
            <div className="cell skip">off</div>
            <div className="cell skip">off</div>
            <div className="lbl">
              <span className="plat x" style={{ width: "22px", height: "22px", fontSize: "10px" }}>
                X
              </span>
              <span>X</span>
            </div>
            <div className="cell ok">✓</div>
            <div className="cell ok">✓</div>
            <div className="cell ok">✓</div>
            <div className="cell need">!</div>
            <div className="cell need">!</div>
            <div className="cell skip">off</div>
            <div className="cell skip">off</div>
            <div className="lbl">
              <span className="plat rumble" style={{ width: "22px", height: "22px", fontSize: "10px" }}>
                RU
              </span>
              <span>Rumble</span>
            </div>
            <div className="cell ok">✓</div>
            <div className="cell ok">✓</div>
            <div className="cell ok">✓</div>
            <div className="cell need">!</div>
            <div className="cell need">!</div>
            <div className="cell skip">off</div>
            <div className="cell skip">off</div>
          </div>
          <div className="sep"></div>
          <div className="row" style={{ flexWrap: "wrap" }}>
            <span className="chip ok">✓ Done</span>
            <span className="chip accent">… Waiting for start time</span>
            <span className="chip warn">! Needs you</span>
            <span className="chip off">off</span>
            <div className="grow"></div>
            <span className="hint">Events are created 7 days ahead.</span>
          </div>
        </section>

        <aside className="card drawer">
          <div className="row">
            <div className="grow">
              <div className="eyebrow">Selected</div>
              <h3 style={{ fontSize: "16px" }}>Thursday 3 Dec</h3>
            </div>
            <span className="chip ok">Template</span>
          </div>
          <label>Title for this day</label>
          <input defaultValue="Dev Stream – Thursday · Building a stream scheduler" />
          <label>Thumbnail</label>
          <div className="row">
            <div className="thumb" style={{ width: "112px", flex: "none" }}></div>
            <button className="btn sm">Replace</button>
          </div>
          <div className="sep"></div>
          <div className="row">
            <div className="grow">
              <b>Skip this day</b>
              <div className="hint">Removes events and cancels the Twitch/Kick jobs.</div>
            </div>
            <button className="btn sm">Skip</button>
          </div>
          <div className="sep"></div>
          <button
            className="btn primary"
            style={{ width: "100%", justifyContent: "center" }}
            data-toast="Saved and synced"
          >
            Save for this day only
          </button>
        </aside>
      </div>
    </main>
  );
}
