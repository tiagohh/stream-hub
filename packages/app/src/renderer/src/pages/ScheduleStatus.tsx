import { useEffect, useState } from "react";
import { CAPABILITIES } from "@streamhub/core/uploads";
import type { Job, JobState } from "@streamhub/core/scheduler";
import { ComingNext } from "../components";

// Words and icons come from the job state only. "Posted" and "Scheduled on platform" appear only when the
// scheduler recorded a platform answer, never as a guess.
const LABEL: Record<JobState, { text: string; icon: string; tone: string }> = {
  scheduled: { text: "Waiting", icon: "◔", tone: "off" },
  uploading: { text: "Uploading", icon: "↑", tone: "accent" },
  on_platform: { text: "Scheduled on platform", icon: "✓", tone: "ok" },
  publishing: { text: "Posting", icon: "↑", tone: "accent" },
  published: { text: "Posted", icon: "✓", tone: "ok" },
  needs_user: { text: "Needs you", icon: "!", tone: "warn" },
  missed: { text: "Missed", icon: "!", tone: "warn" },
  failed: { text: "Failed", icon: "✕", tone: "err" },
  cancelled: { text: "Cancelled", icon: "–", tone: "off" },
};

export default function ScheduleStatus({ title }: { title: (planId: string) => string }) {
  const [jobs, setJobs] = useState<Job[]>([]);
  const [startup, setStartup] = useState<{
    openAtLogin: boolean;
    executableWillLaunchAtLogin: boolean;
  } | null>(null);

  useEffect(() => {
    const load = () => window.streamhub?.listJobs().then((j) => setJobs(j as Job[]));
    load();
    window.streamhub?.getStartup().then(setStartup);
    const t = setInterval(load, 5000);
    return () => clearInterval(t);
  }, []);

  const shown = jobs.filter((j) => j.state !== "cancelled");
  const startsOk = startup?.openAtLogin && startup.executableWillLaunchAtLogin;

  return (
    <section className="card" aria-label="Schedule status" style={{ marginTop: "18px" }}>
      <b>Schedule status</b>
      <div className="hint">What will happen, and what already did.</div>
      {shown.length === 0 && <div className="hint">Nothing scheduled. Save a plan with a future time.</div>}
      {shown.map((j) => {
        const l = LABEL[j.state];
        return (
          <div className="row" key={j.id} style={{ marginTop: "8px" }}>
            <div className="grow">
              {title(j.planId) || "(no title)"} · {CAPABILITIES[j.platform].label}
              <div className="hint">
                {new Date(j.dueAt).toLocaleString()}
                {j.detail ? ` · ${j.detail}` : ""}
              </div>
            </div>
            <span className={`chip ${l.tone}`}>
              <span aria-hidden="true">{l.icon}</span> {l.text}
            </span>
          </div>
        );
      })}

      <div style={{ marginTop: "16px" }}>
        <b>Ready to run unattended</b>
        <ul className="hint" style={{ listStyle: "none", padding: 0 }}>
          <li>
            {startsOk ? "✓" : "✕"} StreamHub starts with Windows (hidden in the tray){" "}
            <button
              className="btn sm"
              onClick={() => window.streamhub?.setStartup(!startup?.openAtLogin).then(setStartup)}
            >
              {startup?.openAtLogin ? "Turn off" : "Turn on"}
            </button>
            {startup?.openAtLogin && !startup.executableWillLaunchAtLogin && (
              <> Windows has this entry disabled (Task Manager, Startup).</>
            )}
          </li>
          <li>
            StreamHub asks Windows not to sleep while a post is waiting for it (not yet tested on Windows 11).
          </li>
          <li>
            <ComingNext /> Platform sign-in check and video file check
          </li>
        </ul>
        <div className="hint">
          Closing the window keeps StreamHub running in the tray. Not covered: sleep you start yourself,
          shutdown, closing the laptop lid, or a restart before you sign in to Windows. YouTube and Facebook
          publish by themselves once the upload has finished; Instagram, TikTok and X need StreamHub running
          at the time.
        </div>
      </div>
    </section>
  );
}
