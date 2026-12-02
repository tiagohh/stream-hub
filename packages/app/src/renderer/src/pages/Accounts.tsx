import { useCallback, useEffect, useState } from "react";
import { SECRET_FIELDS, WRITE_ONLY_NAMES, type SecretField } from "../../../shared/secrets";
import { ComingNext } from "../components";
import { YOUTUBE_LABEL, cleanError, useYouTube } from "../lib/youtube";
import { FACEBOOK_HINT, FACEBOOK_LABEL, useFacebook } from "../lib/facebook";

interface Guide {
  id: SecretField["platform"];
  code: string;
  cls: string;
  name: string;
  steps: string[];
  link?: { href: string; label: string };
  note?: string;
}

// Steps are only what a source we opened states. Anything else says "unverified" instead of guessing.
const guides: Guide[] = [
  {
    id: "google",
    code: "YT",
    cls: "yt",
    name: "YouTube (Google)",
    steps: [
      "In the Google developer console, open your project and go to its credentials (per the googleapis README).",
      "Create OAuth credentials and copy the client ID and client secret here.",
    ],
    note: "Exact console menu names, the YouTube API switch and the app-verification wait are unverified; follow what the console shows.",
  },
  {
    id: "meta",
    code: "FB",
    cls: "fb",
    name: "Facebook Reels (Meta)",
    steps: [
      "In the Meta developer console, create an app and copy its App ID (and App secret, if Meta asks for it) here.",
      "Copy the ID of the Facebook Page you manage here. Reels are posted to that Page.",
    ],
    note: "Unverified: Meta's console steps, whether it accepts StreamHub's sign-in on this PC, how long the Page login lasts, and whether Meta must review the app before you can use it. Follow what Meta shows.",
  },
  {
    id: "twitch",
    code: "TW",
    cls: "tw",
    name: "Twitch",
    steps: [
      "Register an application in the Twitch developer console and copy its client ID and secret here.",
    ],
    note: "The console link and steps are unverified (Twitch docs could not be opened).",
  },
  {
    id: "kick",
    code: "K",
    cls: "kick",
    name: "Kick",
    steps: [
      "Turn on two-factor authentication in your Kick account settings.",
      "Open Account Settings, then the Developer tab.",
      "Create an app. Kick gives you a client ID, a client secret and a redirect URL that you choose.",
    ],
    link: { href: "https://kick.com/settings/developer", label: "Open Kick developer settings" },
    note: "Source: KickDevDocs, kick-apps-setup.md. Kick's token refresh needs the secret, which is an open decision (docs/STATUS.md).",
  },
  {
    id: "x",
    code: "X",
    cls: "x",
    name: "X",
    steps: [
      "Copy your stream key from where X shows it and paste it here. You schedule on X yourself for now.",
    ],
    note: "Where X shows the key is unverified.",
  },
  {
    id: "rumble",
    code: "RU",
    cls: "rumble",
    name: "Rumble",
    steps: ["In your Rumble account, find the stream server URL and stream key and paste them here."],
    note: "Rumble's own docs could not be opened; see docs/RUMBLE.md. You schedule on Rumble yourself for now.",
  },
];

function YouTubeConnect({ tick }: { tick: number }) {
  const yt = useYouTube(tick);
  const chip =
    yt.view === "connected" ? "ok" : yt.view === "not_connected" || yt.view === "loading" ? "off" : "err";
  return (
    <>
      <div className="row" style={{ marginTop: "12px" }}>
        <span className={`chip ${chip}`} role="status" aria-label="YouTube status">
          {YOUTUBE_LABEL[yt.view]}
        </span>
        <div className="grow" />
        {yt.view === "connected" ? (
          <button className="btn sm" disabled={yt.busy} onClick={yt.disconnect}>
            Disconnect YouTube
          </button>
        ) : (
          <button
            className="btn sm primary"
            disabled={yt.busy || yt.view === "unavailable" || yt.view === "no_client"}
            onClick={yt.connect}
          >
            {yt.busy ? "Waiting for sign-in…" : "Connect YouTube"}
          </button>
        )}
      </div>
      {yt.view === "no_client" && (
        <div className="hint" style={{ marginTop: "6px" }}>
          Save your Google client ID below first, then connect.
        </div>
      )}
      {yt.view === "unavailable" && (
        <div className="hint" style={{ marginTop: "6px" }}>
          Windows secure storage is not available, so YouTube cannot be connected or checked right now.
        </div>
      )}
      {yt.view === "connected" && (
        <div className="hint" style={{ marginTop: "6px" }}>
          Disconnect removes StreamHub's saved sign-in on this PC only. It is not revoked at Google (not
          implemented; unverified), so you can also remove access in your Google account.
        </div>
      )}
      {yt.error && (
        <div className="callout err" role="alert" style={{ marginTop: "10px" }}>
          <div>{yt.error}</div>
        </div>
      )}
    </>
  );
}

function FacebookConnect({ tick }: { tick: number }) {
  const fb = useFacebook(tick);
  const chip =
    fb.view === "connected" ? "ok" : fb.view === "not_connected" || fb.view === "loading" ? "off" : "err";
  return (
    <>
      <div className="row" style={{ marginTop: "12px" }}>
        <span className={`chip ${chip}`} role="status" aria-label="Facebook status">
          {FACEBOOK_LABEL[fb.view]}
        </span>
        <div className="grow" />
        {fb.view === "connected" ? (
          <button className="btn sm" disabled={fb.busy} onClick={fb.disconnect}>
            Disconnect Facebook
          </button>
        ) : (
          <button
            className="btn sm primary"
            disabled={fb.busy || fb.view === "unavailable" || fb.view === "no_app" || fb.view === "no_page"}
            onClick={fb.connect}
          >
            {fb.busy ? "Waiting for sign-in…" : "Connect Facebook"}
          </button>
        )}
      </div>
      {(fb.view === "no_app" || fb.view === "no_page") && (
        <div className="hint" style={{ marginTop: "6px" }}>
          {FACEBOOK_HINT[fb.view]} Type the Page ID in the box below.
        </div>
      )}
      {fb.view === "check_failed" && (
        <div style={{ marginTop: "6px" }}>
          <button className="btn sm" onClick={fb.retry}>
            Retry check
          </button>
        </div>
      )}
      {fb.view === "unavailable" && (
        <div className="hint" style={{ marginTop: "6px" }}>
          Windows secure storage is not available, so Facebook cannot be connected or checked right now.
        </div>
      )}
      {fb.view === "connected" && (
        <div className="hint" style={{ marginTop: "6px" }}>
          Disconnect removes StreamHub's saved Page login on this PC only. It is not revoked at Meta (not
          implemented; unverified), so you can also remove access in your Facebook settings.
        </div>
      )}
      {fb.error && (
        <div className="callout err" role="alert" style={{ marginTop: "10px" }}>
          <div>{fb.error}</div>
        </div>
      )}
    </>
  );
}

function Field({
  field,
  saved,
  onChanged,
  say,
}: {
  field: SecretField;
  saved: boolean;
  onChanged: () => void;
  say: (m: string) => void;
}) {
  const [value, setValue] = useState("");
  const id = `field-${field.name}`;
  const run = async (fn: () => Promise<unknown>, ok: string) => {
    try {
      await fn();
      say(ok);
      onChanged();
    } catch (e) {
      say(cleanError(e));
    }
  };
  return (
    <div style={{ marginTop: "12px" }}>
      <div className="row">
        <label htmlFor={id} className="grow">
          {field.label}
        </label>
        <span className={`chip ${saved ? "ok" : "off"}`}>{saved ? "Saved" : "Empty"}</span>
        {!field.usedNow && <ComingNext>Used when login arrives</ComingNext>}
      </div>
      <div className="key">
        <input
          id={id}
          className="grow mono"
          style={{ background: "transparent", border: 0, color: "inherit", outline: "none" }}
          type={field.kind === "id" || field.kind === "url" ? "text" : "password"}
          autoComplete="off"
          spellCheck={false}
          placeholder={saved ? "Saved. Type to replace." : "Paste here"}
          value={value}
          onChange={(e) => setValue(e.target.value)}
        />
        <button
          className="btn sm primary"
          disabled={!value.trim()}
          aria-label={`Save ${field.label}`}
          onClick={() =>
            run(async () => {
              await window.streamhub!.secretsSet({ [field.name]: value });
              setValue("");
            }, `${field.label} saved`)
          }
        >
          Save
        </button>
        {saved && !WRITE_ONLY_NAMES.includes(field.name) && (
          <button
            className="btn sm"
            aria-label={`Copy ${field.label}`}
            onClick={() =>
              run(async () => {
                if (!(await window.streamhub!.secretsCopy(field.name))) throw new Error("Nothing to copy");
              }, "Copied (clipboard clears in 30 s)")
            }
          >
            Copy
          </button>
        )}
        {saved && (
          <button
            className="btn sm ghost"
            aria-label={`Clear ${field.label}`}
            onClick={() => run(() => window.streamhub!.secretsClear(field.name), `${field.label} cleared`)}
          >
            Clear
          </button>
        )}
      </div>
    </div>
  );
}

export default function Accounts() {
  const [status, setStatus] = useState<Record<string, boolean> | null>(null);
  const [storage, setStorage] = useState<{ available: boolean; weak: boolean } | null>(null);
  const [message, setMessage] = useState("");
  const bridge = window.streamhub;

  const [tick, setTick] = useState(0);
  const refresh = useCallback(() => setTick((t) => t + 1), []);
  useEffect(() => {
    let live = true;
    bridge
      ?.secretsStatus()
      .then((v) => live && setStatus(v))
      .catch((e) => live && setMessage(cleanError(e)));
    bridge
      ?.storageStatus()
      .then((v) => live && setStorage(v))
      .catch((e) => live && setMessage(cleanError(e)));
    return () => {
      live = false;
    };
  }, [bridge, tick]);

  const saved = SECRET_FIELDS.filter((f) => status?.[f.name]).length;
  const importEnv = async () => {
    try {
      const r = await bridge!.secretsImportEnv();
      setMessage(r.canceled ? "Import canceled" : `Imported ${r.imported.length} value(s) from the file`);
      refresh();
    } catch (e) {
      setMessage(cleanError(e));
    }
  };

  return (
    <main className="page">
      <div className="page-h">
        <div className="grow">
          <div className="eyebrow">
            Setup · {saved} of {SECRET_FIELDS.length} saved
          </div>
          <h1>Accounts and keys</h1>
          <div className="sub">
            Fill each value once. They are encrypted with your Windows account and never shown again.
          </div>
        </div>
      </div>

      {!bridge && (
        <div className="callout err" role="alert" style={{ marginBottom: "18px" }}>
          <div>
            <b>Secure storage is only available in the desktop app</b>
            Open StreamHub from the installer or start.bat.
          </div>
        </div>
      )}
      {storage && (!storage.available || storage.weak) && (
        <div className="callout err" role="alert" style={{ marginBottom: "18px" }}>
          <div>
            <b>This PC cannot protect saved values</b>
            Saving is blocked until Windows secure storage is available.
          </div>
        </div>
      )}
      {message && (
        <div className="callout" role="status" style={{ marginBottom: "18px" }}>
          <div>{message}</div>
        </div>
      )}

      <div className="bento">
        <section className="card c12">
          <div className="row">
            <div className="grow">
              <b>How your values are kept</b>
              <div className="hint">
                Encrypted with Windows (DPAPI, through Electron safeStorage) in a file inside your user
                profile, not in the app folder. This protects against other Windows users, not against other
                programs running as you. Template settings are separate and are not secret.
              </div>
            </div>
            <ComingNext>Login buttons</ComingNext>
          </div>
        </section>

        {guides.map((g) => (
          <section className="card c6" key={g.id} aria-label={g.name}>
            <div className="row">
              <div className={`plat ${g.cls}`}>{g.code}</div>
              <div className="grow">
                <b>{g.name}</b>
              </div>
              {g.id !== "google" && g.id !== "meta" && (
                <>
                  <button className="btn sm" disabled title="Coming next">
                    Connect
                  </button>
                  <ComingNext />
                </>
              )}
            </div>
            {g.id === "google" && <YouTubeConnect tick={tick} />}
            {g.id === "meta" && <FacebookConnect tick={tick} />}
            <ol className="hint" style={{ margin: "10px 0 0 18px", padding: 0 }}>
              {g.steps.map((s) => (
                <li key={s}>{s}</li>
              ))}
            </ol>
            {g.link && (
              <a className="hint" href={g.link.href} target="_blank" rel="noreferrer">
                {g.link.label}
              </a>
            )}
            {g.note && (
              <div className="hint" style={{ marginTop: "6px" }}>
                {g.note}
              </div>
            )}
            {SECRET_FIELDS.filter((f) => f.platform === g.id).map((f) => (
              <Field key={f.name} field={f} saved={!!status?.[f.name]} onChanged={refresh} say={setMessage} />
            ))}
          </section>
        ))}

        <section className="card c6">
          <div className="row">
            <div className="grow">
              <b>Import from .env</b>
              <div className="hint">
                Reads the setting names in .env.example once and moves them into encrypted storage. Other
                lines are ignored.
              </div>
            </div>
            <button className="btn" disabled={!bridge} onClick={importEnv}>
              Choose file…
            </button>
          </div>
        </section>

        <section className="card c12">
          <b>Still to decide</b>
          <ul className="hint" style={{ margin: "8px 0 0 18px", padding: 0 }}>
            <li>Kick client secret versus the no-secrets-in-the-app rule.</li>
            <li>X access level and whether the Livestream API is available to you.</li>
            <li>Whether Twitch scheduling needs Affiliate or Partner (unverified).</li>
          </ul>
          <div className="hint" style={{ marginTop: "6px" }}>
            Open items are tracked in TODO.md.
          </div>
        </section>
      </div>
    </main>
  );
}
