// @vitest-environment node
import { mkdtemp, readFile, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { AmbiguousError, NeedsUserError, type Job } from "@streamhub/core/scheduler";
import { GOOGLE_OAUTH } from "@streamhub/core/oauth";
import { YOUTUBE_INIT_URL } from "@streamhub/core/youtube-upload";
import { SecretStore, SecretUnavailableError, type Cipher } from "./secrets";
import { YouTubeAuth, createYouTubeRunner, type YouTubeDeps } from "./youtube";
import { routedRunner, notBuiltRunner } from "./scheduler";
import { emptyPost, type SavedPlan, type VideoPaths } from "../shared/uploads";
import { YOUTUBE_REFRESH_TOKEN, YOUTUBE_SECRET_NAMES, SECRET_NAMES, parseEnv } from "../shared/secrets";

const fakeCipher = (state: { up: boolean } = { up: true }): Cipher => ({
  available: async () => state.up,
  encrypt: async (s) => Buffer.from(`enc:${s}`.split("").reverse().join("")),
  decrypt: async (b) => {
    if (!state.up) throw new Error("locked");
    const t = b.toString().split("").reverse().join("");
    return { value: t.slice(4), stale: false };
  },
});

const PICK = "11111111-2222-4333-8444-555555555555";
const DUE = "2026-12-05T18:00:00.000Z";
const SESSION = "https://www.googleapis.com/upload/youtube/v3/videos?upload_id=1";

async function setup(
  over: { planFile?: boolean; paths?: boolean; connected?: boolean; client?: boolean } = {},
) {
  const dir = await mkdtemp(join(tmpdir(), "yt-"));
  const state = { up: true };
  const cipher = fakeCipher(state);
  const settings = new SecretStore(join(dir, "secrets.json"), cipher);
  const tokens = new SecretStore(join(dir, "youtube-secrets.json"), cipher, YOUTUBE_SECRET_NAMES);
  if (over.client !== false)
    await settings.setMany({ GOOGLE_CLIENT_ID: "cid", GOOGLE_CLIENT_SECRET: "csec" });
  if (over.connected !== false) await tokens.setMany({ [YOUTUBE_REFRESH_TOKEN]: "RT" });
  const video = join(dir, "clip.mp4");
  await writeFile(video, "bytes!");
  const st = await stat(video);
  const plan: SavedPlan = {
    id: "p1",
    savedAt: DUE,
    file: over.planFile === false ? null : { name: "clip.mp4", size: st.size, pickId: PICK },
    post: {
      ...emptyPost(),
      title: "Title",
      description: "Desc",
      tags: ["x"],
      scheduledAt: DUE,
      platforms: ["youtube"],
    },
  };
  const paths: VideoPaths = {
    version: 1,
    picks:
      over.paths === false
        ? {}
        : { [PICK]: { path: video, name: "clip.mp4", size: st.size, mtimeMs: st.mtimeMs } },
  };
  const calls: { url: string; init: RequestInit }[] = [];
  let putResponse = () =>
    new Response(JSON.stringify({ id: "vid9", status: { privacyStatus: "private", publishAt: DUE } }));
  const fetchFn = vi.fn(async (url: string | URL | Request, init: RequestInit = {}) => {
    const u = String(url);
    calls.push({ url: u, init });
    if (u === GOOGLE_OAUTH.tokenUrl) {
      const form = init.body as URLSearchParams;
      if (form.get("grant_type") === "authorization_code")
        return new Response(
          JSON.stringify({ access_token: "AT", refresh_token: "NEWRT", scope: GOOGLE_OAUTH.scope }),
        );
      return new Response(JSON.stringify({ access_token: "AT", expires_in: 3600 }));
    }
    if (u === YOUTUBE_INIT_URL) return new Response("", { headers: { Location: SESSION } });
    if (u === SESSION) {
      await new Response(init.body as BodyInit).arrayBuffer();
      return putResponse();
    }
    throw new Error(`unexpected ${u}`);
  });
  const deps: YouTubeDeps = {
    settings,
    tokens,
    fetch: fetchFn as unknown as typeof fetch,
    now: () => Date.parse("2026-12-05T10:00:00Z"),
    loadPlans: async () => [plan],
    loadPaths: async () => paths,
  };
  const job: Job = {
    id: "p1:youtube",
    planId: "p1",
    platform: "youtube",
    mode: "native",
    dueAt: DUE,
    state: "uploading",
    attempts: 1,
    updatedAt: DUE,
  };
  return {
    dir,
    state,
    settings,
    tokens,
    deps,
    job,
    calls,
    plan,
    paths,
    setPut: (f: typeof putResponse) => (putResponse = f),
  };
}

describe("YouTube runner", () => {
  it("resolves the saved file after a restart, refreshes a token and uploads private + scheduled", async () => {
    const s = await setup();
    const out = await createYouTubeRunner(s.deps).uploadScheduled(s.job);
    expect(out).toEqual({ remoteId: "vid9" });
    const init = s.calls.find((c) => c.url === YOUTUBE_INIT_URL)!;
    expect(JSON.parse(String(init.init.body)).status).toEqual({ privacyStatus: "private", publishAt: DUE });
    expect(s.calls[0]!.url).toBe(GOOGLE_OAUTH.tokenUrl);
  });

  it("asks the owner when the plan has no picked video, the pick is unknown, or the file changed", async () => {
    for (const o of [{ planFile: false }, { paths: false }]) {
      const s = await setup(o);
      await expect(createYouTubeRunner(s.deps).uploadScheduled(s.job)).rejects.toBeInstanceOf(NeedsUserError);
      expect(s.calls.filter((c) => c.url === YOUTUBE_INIT_URL)).toHaveLength(0);
    }
    const s = await setup();
    await writeFile(s.paths.picks[PICK]!.path, "different length now");
    await expect(createYouTubeRunner(s.deps).uploadScheduled(s.job)).rejects.toThrow(/changed/);
  });

  it("needs the owner when the Google client or the login is missing, but only retries when the store is unavailable", async () => {
    await expect(
      createYouTubeRunner((await setup({ client: false })).deps).uploadScheduled((await setup()).job),
    ).rejects.toBeInstanceOf(NeedsUserError);
    const s = await setup({ connected: false });
    await expect(createYouTubeRunner(s.deps).uploadScheduled(s.job)).rejects.toBeInstanceOf(NeedsUserError);
    const u = await setup();
    u.state.up = false;
    const err = await createYouTubeRunner(u.deps)
      .uploadScheduled(u.job)
      .catch((e) => e);
    expect(err).toBeInstanceOf(SecretUnavailableError);
    expect(err).not.toBeInstanceOf(NeedsUserError);
    expect(u.calls).toHaveLength(0);
  });

  it("a refresh answered invalid_grant deletes the stored token and ends in Needs you", async () => {
    const s = await setup();
    const real = s.deps.fetch;
    s.deps.fetch = (async (url: string, init: RequestInit) =>
      url === GOOGLE_OAUTH.tokenUrl
        ? new Response('{"error":"invalid_grant"}', { status: 400 })
        : real(url, init)) as typeof fetch;
    await expect(createYouTubeRunner(s.deps).uploadScheduled(s.job)).rejects.toBeInstanceOf(NeedsUserError);
    expect((await s.tokens.lookup(YOUTUBE_REFRESH_TOKEN)).state).toBe("absent");
  });

  it("duplicate-safety: after an uncertain answer the same job is never sent again in this run", async () => {
    const s = await setup();
    s.setPut(() => new Response("x", { status: 500 }));
    const runner = createYouTubeRunner(s.deps);
    await expect(runner.uploadScheduled(s.job)).rejects.toBeInstanceOf(AmbiguousError);
    const puts = () => s.calls.filter((c) => c.url === SESSION).length;
    expect(puts()).toBe(1);
    await expect(runner.uploadScheduled(s.job)).rejects.toBeInstanceOf(AmbiguousError);
    expect(puts()).toBe(1);
  });

  it("duplicate-safety: a finished job returns the same video instead of uploading again", async () => {
    const s = await setup();
    const runner = createYouTubeRunner(s.deps);
    await runner.uploadScheduled(s.job);
    await runner.uploadScheduled(s.job);
    expect(s.calls.filter((c) => c.url === SESSION)).toHaveLength(1);
  });

  it("refuses when the plan's time no longer matches the job", async () => {
    const s = await setup();
    await expect(
      createYouTubeRunner(s.deps).uploadScheduled({ ...s.job, dueAt: "2026-12-06T18:00:00.000Z" }),
    ).rejects.toThrow(/time changed/);
  });

  it("only YouTube is routed to the uploader; other platforms keep the not-built answer", async () => {
    const yt = { uploadScheduled: vi.fn(async () => ({ remoteId: "y" })), publishNow: vi.fn() };
    const r = routedRunner({ youtube: yt });
    const job = (platform: Job["platform"]) => ({ id: "a", platform }) as Job;
    expect(await r.uploadScheduled(job("youtube"))).toEqual({ remoteId: "y" });
    await expect(r.publishNow(job("x"))).rejects.toBeInstanceOf(NeedsUserError);
    await expect(r.uploadScheduled(job("facebook"))).rejects.toThrow(/not built/);
    expect(notBuiltRunner).toBeDefined();
  });
});

describe("secret namespace isolation", () => {
  it("the OAuth token file and the settings file cannot read or write each other's names", async () => {
    const s = await setup();
    await expect(s.settings.setMany({ [YOUTUBE_REFRESH_TOKEN]: "x" })).rejects.toThrow(/Unknown setting/);
    await expect(s.settings.lookup(YOUTUBE_REFRESH_TOKEN)).rejects.toThrow(/Unknown setting/);
    await expect(s.tokens.setMany({ GOOGLE_CLIENT_ID: "x" })).rejects.toThrow(/Unknown setting/);
    expect(await s.tokens.status()).toEqual({ [YOUTUBE_REFRESH_TOKEN]: true });
    expect(SECRET_NAMES).not.toContain(YOUTUBE_REFRESH_TOKEN);
    const files = [
      await readFile(join(s.dir, "secrets.json"), "utf8"),
      await readFile(join(s.dir, "youtube-secrets.json"), "utf8"),
    ];
    expect(files[0]).not.toContain(YOUTUBE_REFRESH_TOKEN);
    expect(files.join("")).not.toContain('RT"');
  });

  it("the .env import never accepts the token name", () => {
    expect(parseEnv(`${YOUTUBE_REFRESH_TOKEN}=abc\nGOOGLE_CLIENT_ID=ok`)).toEqual({ GOOGLE_CLIENT_ID: "ok" });
  });
});

describe("YouTubeAuth", () => {
  const fakeLoop = (code = "CODE") => {
    const l = {
      redirectUri: "http://127.0.0.1:5555/oauth/callback",
      code: Promise.resolve(code),
      close: vi.fn(),
    };
    return { l, start: vi.fn(async () => l) };
  };

  it("builds the address itself, exchanges the code with PKCE and stores only the refresh token", async () => {
    const s = await setup({ connected: false });
    const { l, start } = fakeLoop();
    const opened: string[] = [];
    const auth = new YouTubeAuth({
      ...s.deps,
      startLoopback: start,
      openExternal: async (u) => void opened.push(u),
    });
    expect(await auth.status()).toEqual({ state: "not_connected", connecting: false });
    expect(await auth.connect()).toEqual({ state: "connected", connecting: false });
    const u = new URL(opened[0]!);
    expect(u.origin).toBe("https://accounts.google.com");
    expect(u.searchParams.get("redirect_uri")).toBe(l.redirectUri);
    expect(u.searchParams.get("scope")).toBe(GOOGLE_OAUTH.scope);
    const form = s.calls.find((c) => c.url === GOOGLE_OAUTH.tokenUrl)!.init.body as URLSearchParams;
    expect(form.get("code")).toBe("CODE");
    expect(form.get("code_verifier")).toBeTruthy();
    expect(await s.tokens.lookup(YOUTUBE_REFRESH_TOKEN)).toEqual({ state: "value", value: "NEWRT" });
    expect(l.close).toHaveBeenCalled();
    expect(await readFile(join(s.dir, "youtube-secrets.json"), "utf8")).not.toContain("NEWRT");
  });

  it("allows only one sign-in at a time", async () => {
    const s = await setup({ connected: false });
    let release!: (c: string) => void;
    const l = {
      redirectUri: "http://127.0.0.1:1/oauth/callback",
      code: new Promise<string>((r) => (release = r)),
      close: vi.fn(),
    };
    const auth = new YouTubeAuth({ ...s.deps, startLoopback: async () => l, openExternal: async () => {} });
    const first = auth.connect();
    await expect(auth.connect()).rejects.toThrow(/already open/);
    release("C");
    await first;
  });

  it("reports unavailable (not absent) when the key store cannot decrypt, and disconnect removes the token", async () => {
    const s = await setup();
    const auth = new YouTubeAuth(s.deps);
    s.state.up = false;
    expect((await auth.status()).state).toBe("unavailable");
    s.state.up = true;
    expect((await auth.disconnect()).state).toBe("not_connected");
  });

  it("fails without storing anything when the sign-in is denied", async () => {
    const s = await setup({ connected: false });
    const l = {
      redirectUri: "http://127.0.0.1:1/oauth/callback",
      code: Promise.reject(new Error("denied")),
      close: vi.fn(),
    };
    l.code.catch(() => undefined);
    const auth = new YouTubeAuth({ ...s.deps, startLoopback: async () => l, openExternal: async () => {} });
    await expect(auth.connect()).rejects.toThrow("denied");
    expect((await s.tokens.lookup(YOUTUBE_REFRESH_TOKEN)).state).toBe("absent");
    expect((await auth.status()).connecting).toBe(false);
  });
});
