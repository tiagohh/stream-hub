import { useEffect, useMemo, useState } from "react";
import {
  CAPABILITIES,
  UPLOAD_PLATFORMS,
  buildCopy,
  checkPlatform,
  suggestCaption,
  type UploadPlatform,
  type VideoPost,
} from "@streamhub/core/uploads";
import {
  defaultUploads,
  emptyPost,
  uploadsProblem,
  type SavedPlan,
  type SavedVideo,
  type UploadsConfig,
} from "../../../shared/uploads";
import { ComingNext } from "../components";
import { useYouTube } from "../lib/youtube";
import { FACEBOOK_HINT, useFacebook } from "../lib/facebook";
import ScheduleStatus from "./ScheduleStatus";

const MODE_LABEL = {
  native: "Platform schedules it",
  timer: "StreamHub timer",
  manual: "You finish it",
} as const;
const pad = (n: number) => String(n).padStart(2, "0");
const toLocalInput = (iso: string) => {
  const d = new Date(iso);
  if (!iso || Number.isNaN(d.getTime())) return "";
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};
const toIso = (local: string) => {
  const d = new Date(local);
  return local && !Number.isNaN(d.getTime()) ? d.toISOString() : "";
};
const mb = (n: number) => `${(n / 1024 / 1024).toFixed(1)} MB`;

export default function PostVideos({ onOpenAccounts }: { onOpenAccounts?: () => void } = {}) {
  const [file, setFile] = useState<SavedVideo | null>(null);
  const [post, setPost] = useState<VideoPost>(emptyPost);
  const [when, setWhen] = useState("");
  const [tags, setTags] = useState("");
  const [plans, setPlans] = useState<SavedPlan[]>([]);
  const [msg, setMsg] = useState("");
  const [error, setError] = useState("");
  const yt = useYouTube();
  const fb = useFacebook();

  useEffect(() => {
    window.streamhub?.loadUploads().then((stored) => {
      if (stored && !uploadsProblem(stored)) setPlans((stored as UploadsConfig).plans);
    });
  }, []);

  const full: VideoPost = { ...post, scheduledAt: toIso(when) };
  const issues = useMemo(
    () =>
      Object.fromEntries(
        post.platforms.map((p) => [
          p,
          checkPlatform({ ...post, scheduledAt: toIso(when) }, p, file, new Date()),
        ]),
      ) as Record<string, ReturnType<typeof checkPlatform>>,
    [post, when, file],
  );
  const set = <K extends keyof VideoPost>(k: K, v: VideoPost[K]) => setPost((p) => ({ ...p, [k]: v }));
  const setTagText = (text: string) => {
    setTags(text);
    set(
      "tags",
      text
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean),
    );
  };
  const togglePlatform = (p: UploadPlatform) =>
    set(
      "platforms",
      post.platforms.includes(p) ? post.platforms.filter((x) => x !== p) : [...post.platforms, p],
    );
  const override = (p: UploadPlatform, patch: { title?: string; caption?: string }) =>
    set("overrides", { ...post.overrides, [p]: { ...post.overrides[p], ...patch } });

  const pick = async () => {
    setError("");
    try {
      const v = await window.streamhub?.pickVideo();
      if (v) setFile({ name: v.name, size: v.size, pickId: v.id });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not open that file");
    }
  };

  const persist = async (next: SavedPlan[], done: string) => {
    setError("");
    try {
      await window.streamhub?.saveUploads({ ...defaultUploads(), plans: next });
      setPlans(next);
      setMsg(done);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save");
    }
  };

  const canSave = post.title.trim() !== "" && post.platforms.length > 0;
  const savePlan = () =>
    persist(
      [...plans, { id: crypto.randomUUID(), savedAt: new Date().toISOString(), file, post: full }],
      "Plan saved on this PC",
    );
  const loadPlan = (p: SavedPlan) => {
    setPost(p.post);
    setWhen(toLocalInput(p.post.scheduledAt));
    setTags(p.post.tags.join(", "));
    setFile(p.file);
    setMsg("Plan loaded. Choose the video again to upload it.");
  };

  return (
    <main className="page">
      <div className="page-h">
        <div className="grow">
          <div className="eyebrow">One video, one set of details</div>
          <h1>Post videos</h1>
          <div className="sub">
            Fill the details once. Each platform gets the copy it can use, and you see what needs your
            attention.
          </div>
        </div>
        {msg && (
          <span className="chip ok" role="status">
            {msg}
          </span>
        )}
        <button className="btn primary" disabled={!canSave} onClick={savePlan}>
          Save plan
        </button>
      </div>

      <div className="callout warn" role="note" style={{ marginBottom: "18px" }}>
        <div>
          <b>
            <ComingNext /> Uploading and publishing
          </b>
          Scheduling is built: saved plans become jobs that survive restarts. Nothing is sent to any platform
          until platform login and the uploader are added; at the due time a job tells you it could not send.
        </div>
      </div>
      {post.platforms.includes("youtube") && yt.view !== "loading" && yt.view !== "connected" && (
        <div className="callout warn" role="alert" style={{ marginBottom: "18px" }}>
          <div>
            <b>{yt.view === "no_client" ? "YouTube needs a Google client ID" : "YouTube is not connected"}</b>
            {yt.view === "unavailable"
              ? "StreamHub cannot check YouTube because Windows secure storage is unavailable. "
              : yt.view === "no_client"
                ? "Add your Google client ID on the Accounts page, then connect YouTube. "
                : "A YouTube upload cannot be sent until you connect on the Accounts page. "}
            <button type="button" className="btn sm" onClick={onOpenAccounts}>
              Open Accounts
            </button>
          </div>
        </div>
      )}
      {post.platforms.includes("facebook") && fb.view !== "loading" && fb.view !== "connected" && (
        <div className="callout warn" role="alert" style={{ marginBottom: "18px" }}>
          <div>
            <b>
              {fb.view === "no_app"
                ? "Facebook needs a Meta App ID"
                : fb.view === "no_page"
                  ? "Facebook needs a Page"
                  : fb.view === "check_failed"
                    ? "StreamHub couldn't check Facebook"
                    : "Facebook is not connected"}
            </b>
            {fb.view === "unavailable"
              ? "StreamHub cannot check Facebook because Windows secure storage is unavailable. "
              : fb.view === "no_app" || fb.view === "no_page"
                ? `${FACEBOOK_HINT[fb.view]} `
                : fb.view === "check_failed"
                  ? `Retry in a moment. ${fb.error} `
                  : "A Facebook Reel cannot be sent until you connect on the Accounts page. "}
            <button type="button" className="btn sm" onClick={onOpenAccounts}>
              Open Accounts
            </button>
            {fb.view === "check_failed" && (
              <button type="button" className="btn sm" onClick={fb.retry}>
                Retry
              </button>
            )}
          </div>
        </div>
      )}
      {error && (
        <div className="callout err" role="alert" style={{ marginBottom: "18px" }}>
          <div>{error}</div>
        </div>
      )}

      <div className="two">
        <section className="card" aria-label="Video and details">
          <div className="row">
            <div className="grow">
              <b>Video</b>
              <div className="hint">{file ? `${file.name} · ${mb(file.size)}` : "No video chosen"}</div>
            </div>
            <button className="btn sm" onClick={pick}>
              {file ? "Change video" : "Choose video"}
            </button>
          </div>
          <label htmlFor="v-title">Shared title</label>
          <input id="v-title" value={post.title} onChange={(e) => set("title", e.target.value)} />
          <label htmlFor="v-desc">Description</label>
          <textarea
            id="v-desc"
            value={post.description}
            onChange={(e) => set("description", e.target.value)}
          />
          <label htmlFor="v-tags">Tags (comma separated)</label>
          <input id="v-tags" value={tags} onChange={(e) => setTagText(e.target.value)} />
          <label htmlFor="v-when">Publish at (this PC&apos;s time zone)</label>
          <input id="v-when" type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} />
          <fieldset style={{ border: 0, padding: 0, margin: "14px 0 0" }}>
            <legend className="eyebrow">Send to</legend>
            {UPLOAD_PLATFORMS.map((p) => (
              <label key={p} style={{ display: "flex", gap: "8px", alignItems: "center", margin: "6px 0" }}>
                <input
                  type="checkbox"
                  checked={post.platforms.includes(p)}
                  onChange={() => togglePlatform(p)}
                  style={{ width: "auto" }}
                />
                {CAPABILITIES[p].label}
                <span className="chip">{MODE_LABEL[CAPABILITIES[p].schedule]}</span>
              </label>
            ))}
          </fieldset>
          {post.platforms.includes("youtube") && (
            <fieldset style={{ border: 0, padding: 0, margin: "14px 0 0" }}>
              <legend className="eyebrow">YouTube format</legend>
              {(["video", "short"] as const).map((k) => (
                <label key={k} style={{ display: "inline-flex", gap: "6px", marginRight: "16px" }}>
                  <input
                    type="radio"
                    name="yt-kind"
                    checked={post.youtubeKind === k}
                    onChange={() => set("youtubeKind", k)}
                    style={{ width: "auto" }}
                  />
                  {k === "video" ? "Video" : "Short"}
                </label>
              ))}
            </fieldset>
          )}
        </section>

        <div>
          {post.platforms.length === 0 && (
            <section className="card">
              <div className="hint">Choose at least one platform to see what it will receive.</div>
            </section>
          )}
          {post.platforms.map((p) => {
            const cap = CAPABILITIES[p];
            const copy = buildCopy(full, p);
            const list = issues[p] ?? [];
            return (
              <section className="card" key={p} aria-label={cap.label} style={{ marginBottom: "14px" }}>
                <div className="row">
                  <b className="grow">{cap.label}</b>
                  <span className="chip">{MODE_LABEL[cap.schedule]}</span>
                </div>
                <div className="hint">{cap.note}</div>
                {copy.caption !== undefined ? (
                  <>
                    <label htmlFor={`o-${p}`}>Caption</label>
                    <textarea
                      id={`o-${p}`}
                      value={copy.caption}
                      onChange={(e) => override(p, { caption: e.target.value })}
                    />
                    <button className="btn sm" onClick={() => override(p, { caption: suggestCaption(full) })}>
                      Fill from title, description and tags
                    </button>
                  </>
                ) : (
                  <>
                    <label htmlFor={`o-${p}`}>Title</label>
                    <input
                      id={`o-${p}`}
                      value={copy.title ?? ""}
                      onChange={(e) => override(p, { title: e.target.value })}
                    />
                    <div className="hint">
                      Description and tags are sent as written above
                      {p === "facebook" ? " (Facebook has no tags field)" : ""}.
                    </div>
                  </>
                )}
                <ul className="hint" style={{ margin: "10px 0 0 18px", padding: 0 }}>
                  {list.map((i, n) => (
                    <li
                      key={n}
                      role={i.level === "block" ? "alert" : undefined}
                      style={{ color: i.level === "block" ? "var(--err)" : undefined }}
                    >
                      <b>{i.level === "block" ? "Blocked: " : i.level === "warn" ? "Check: " : "Note: "}</b>
                      {i.text}
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
        </div>
      </div>

      <section className="card" aria-label="Saved plans" style={{ marginTop: "18px" }}>
        <b>Saved plans</b>
        {plans.length === 0 && <div className="hint">None yet.</div>}
        {plans.map((p) => (
          <div className="row" key={p.id} style={{ marginTop: "8px" }}>
            <div className="grow">
              {p.post.title || "(no title)"}
              <div className="hint">
                {p.post.platforms.map((x) => CAPABILITIES[x].label).join(", ")} ·{" "}
                {p.post.scheduledAt ? new Date(p.post.scheduledAt).toLocaleString() : "no time set"}
              </div>
            </div>
            <button className="btn sm" onClick={() => loadPlan(p)}>
              Open
            </button>
            <button
              className="btn sm ghost"
              onClick={() =>
                persist(
                  plans.filter((x) => x.id !== p.id),
                  "Plan deleted",
                )
              }
            >
              Delete
            </button>
          </div>
        ))}
      </section>

      <ScheduleStatus title={(id) => plans.find((p) => p.id === id)?.post.title ?? ""} />
    </main>
  );
}
