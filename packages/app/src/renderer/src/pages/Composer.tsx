import { useEffect, useState } from "react";
import { planForDate } from "@streamhub/core/template";
import { useConfig } from "../config";
import { formatDuration, isoInZone, parseDuration } from "../lib/plan";

const DAYS = [
  ["Mon", 1],
  ["Tue", 2],
  ["Wed", 3],
  ["Thu", 4],
  ["Fri", 5],
  ["Sat", 6],
  ["Sun", 0],
] as const;

export default function Composer() {
  const { config, save } = useConfig();
  const t = config.template;
  const [draft, setDraft] = useState({
    pattern: t.titlePattern,
    topic: t.topic ?? "",
    description: t.description,
    time: t.time,
    duration: formatDuration(t.durationMin),
    prep: `${config.prepLeadMin} min`,
    days: t.days,
  });
  const [saved, setSaved] = useState("");
  const set = <K extends keyof typeof draft>(k: K, v: (typeof draft)[K]) =>
    setDraft((d) => ({ ...d, [k]: v }));

  const durationMin = parseDuration(draft.duration);
  const prepMin = parseDuration(draft.prep);
  const timeOk = /^([01]\d|2[0-3]):[0-5]\d$/.test(draft.time);
  const valid =
    draft.pattern.trim() !== "" &&
    durationMin !== null &&
    prepMin !== null &&
    timeOk &&
    draft.days.length > 0;

  // Preview uses the next template day so it reflects the real variable expansion.
  const preview = (() => {
    const tpl = {
      ...t,
      titlePattern: draft.pattern,
      topic: draft.topic,
      description: draft.description,
      days: [0, 1, 2, 3, 4, 5, 6],
    };
    const d = new Date();
    return planForDate(tpl, isoInZone(d, t.timezone));
  })();
  const title = preview?.title ?? "";

  useEffect(() => {
    if (saved) {
      const id = setTimeout(() => setSaved(""), 2500);
      return () => clearTimeout(id);
    }
  }, [saved]);

  const onSave = async () => {
    if (!valid) return;
    await save({
      ...config,
      prepLeadMin: prepMin!,
      template: {
        ...t,
        titlePattern: draft.pattern,
        topic: draft.topic,
        description: draft.description,
        time: draft.time,
        durationMin: durationMin!,
        days: draft.days,
      },
    });
    setSaved("Template saved");
  };

  const toggleDay = (d: number) =>
    set("days", draft.days.includes(d) ? draft.days.filter((x) => x !== d) : [...draft.days, d]);
  const bad = (cond: boolean) => (cond ? { borderColor: "var(--err)" } : undefined);

  return (
    <main className="page">
      <div className="page-h">
        <div className="grow">
          <div className="eyebrow">Applies to every stream</div>
          <h1>Daily template</h1>
          <div className="sub">Write once. The preview shows exactly what each platform will receive.</div>
        </div>
        {saved && <span className="chip ok">{saved}</span>}
        <button className="btn primary" disabled={!valid} onClick={onSave}>
          Save template
        </button>
      </div>
      <div className="two">
        <section className="card">
          <label htmlFor="f-pattern" style={{ marginTop: 0 }}>
            Title pattern
          </label>
          <input
            id="f-pattern"
            value={draft.pattern}
            onChange={(e) => set("pattern", e.target.value)}
            style={bad(draft.pattern.trim() === "")}
          />
          <div className="hint">
            Variables: <kbd>{"{date}"}</kbd> <kbd>{"{weekday}"}</kbd> <kbd>{"{topic}"}</kbd>
          </div>
          <label htmlFor="f-topic">Topic</label>
          <input id="f-topic" value={draft.topic} onChange={(e) => set("topic", e.target.value)} />
          <label htmlFor="f-desc">Description</label>
          <textarea
            id="f-desc"
            value={draft.description}
            onChange={(e) => set("description", e.target.value)}
          />
          <div className="two" style={{ marginTop: 0 }}>
            <div>
              <label htmlFor="f-time">Start ({t.timezone})</label>
              <input
                id="f-time"
                value={draft.time}
                onChange={(e) => set("time", e.target.value)}
                style={bad(!timeOk)}
                placeholder="HH:MM"
              />
            </div>
            <div>
              <label htmlFor="f-duration">Duration</label>
              <input
                id="f-duration"
                value={draft.duration}
                onChange={(e) => set("duration", e.target.value)}
                style={bad(durationMin === null)}
              />
            </div>
          </div>
          <label>Days</label>
          <div className="row" style={{ flexWrap: "wrap" }}>
            {DAYS.map(([name, n]) => (
              <button
                key={n}
                type="button"
                className={`chip${draft.days.includes(n) ? " ok" : ""}`}
                onClick={() => toggleDay(n)}
                aria-pressed={draft.days.includes(n)}
              >
                {name}
              </button>
            ))}
          </div>
          <div className="sep"></div>
          <div className="row">
            <div className="grow">
              <label htmlFor="f-prep" style={{ margin: 0, fontWeight: 600, color: "var(--text)" }}>
                Prep lead time
              </label>
              <div className="hint">When Twitch and Kick receive the day's title.</div>
            </div>
            <div style={{ width: "110px" }}>
              <input
                id="f-prep"
                value={draft.prep}
                onChange={(e) => set("prep", e.target.value)}
                style={bad(prepMin === null)}
              />
            </div>
          </div>
        </section>
        <section className="col">
          <div className="card">
            <div className="row">
              <div className="plat yt">YT</div>
              <b className="grow">YouTube</b>
              <span className={`chip ${title.length <= 100 ? "ok" : "err"}`}>Title {title.length}/100</span>
            </div>
            <div style={{ marginTop: 12, fontWeight: 600 }}>{title}</div>
            <div className="hint">{draft.description}</div>
          </div>
          <div className="card">
            <div className="row">
              <div className="plat tw">TW</div>
              <b className="grow">Twitch</b>
              <span className={`chip ${title.length <= 140 ? "ok" : "err"}`}>Title {title.length}/140</span>
            </div>
            <div style={{ marginTop: 12, fontWeight: 600 }}>{title}</div>
            <div className="chips row" style={{ marginTop: 8 }}>
              <span className="chip off">Description</span>
              <span className="chip off">Thumbnail</span>
              <span className="hint">Not offered by Twitch's API</span>
            </div>
          </div>
          <div className="card">
            <div className="row">
              <div className="plat kick">K</div>
              <b className="grow">Kick</b>
              <span className="chip">Title</span>
            </div>
            <div style={{ marginTop: 12, fontWeight: 600 }}>{title}</div>
            <div className="chips row" style={{ marginTop: 8 }}>
              <span className="chip off">Description</span>
              <span className="chip off">Thumbnail</span>
            </div>
          </div>
          <div className="card">
            <div className="row">
              <div className="plat x">X</div>
              <b className="grow">X</b>
              <span className="chip warn">Manual</span>
            </div>
            <div style={{ marginTop: 12, fontWeight: 600 }}>{title}</div>
            <div className="hint">Copied to your clipboard when it's time to post.</div>
          </div>
          <div className="card">
            <div className="row">
              <div className="plat rumble">RU</div>
              <b className="grow">Rumble</b>
              <span className="chip warn">Manual</span>
            </div>
            <div style={{ marginTop: 12, fontWeight: 600 }}>{title}</div>
            <div className="hint">Copied to your clipboard when it's time to post.</div>
          </div>
        </section>
      </div>
    </main>
  );
}
