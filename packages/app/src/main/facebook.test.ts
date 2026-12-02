// @vitest-environment node
import { mkdtemp, readFile, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { AmbiguousError, NeedsUserError, type Job } from "@streamhub/core/scheduler";
import { FACEBOOK_OAUTH } from "@streamhub/core/facebook-oauth";
import { facebookReelsUrl, facebookUploadUrl } from "@streamhub/core/facebook-reels";
import { SecretStore, SecretUnavailableError, type Cipher } from "./secrets";
import { FacebookAuth, createFacebookRunner, type FacebookDeps } from "./facebook";
import { routedRunner } from "./scheduler";
import { emptyPost, type SavedPlan, type VideoPaths } from "../shared/uploads";
import {
  FACEBOOK_PAGE_ID,
  FACEBOOK_PAGE_TOKEN,
  FACEBOOK_SECRET_NAMES,
  SECRET_NAMES,
  YOUTUBE_SECRET_NAMES,
  parseEnv,
  parseSecretValues,
  secretNameArg,
} from "../shared/secrets";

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
const START = `${facebookReelsUrl("PAGE")}?upload_phase=start`;
const UPLOAD = facebookUploadUrl("V1");
const FINISH = facebookReelsUrl("PAGE");

async function setup(over: { connected?: boolean; planFile?: boolean; app?: boolean } = {}) {
  const dir = await mkdtemp(join(tmpdir(), "fb-"));
  const state = { up: true };
  const cipher = fakeCipher(state);
  const settings = new SecretStore(join(dir, "secrets.json"), cipher);
  const tokens = new SecretStore(join(dir, "facebook-secrets.json"), cipher, FACEBOOK_SECRET_NAMES);
  if (over.app !== false)
    await settings.setMany({ META_APP_ID: "APP", META_APP_SECRET: "SEC", META_PAGE_ID: "PAGE" });
  if (over.connected !== false)
    await tokens.setMany({ [FACEBOOK_PAGE_TOKEN]: "PT", [FACEBOOK_PAGE_ID]: "PAGE" });
  const video = join(dir, "clip.mp4");
  await writeFile(video, "bytes!");
  const st = await stat(video);
  const plan: SavedPlan = {
    id: "p1",
    savedAt: DUE,
    file: over.planFile === false ? null : { name: "clip.mp4", size: st.size, pickId: PICK },
    post: { ...emptyPost(), title: "Title", description: "Desc", scheduledAt: DUE, platforms: ["facebook"] },
  };
  const paths: VideoPaths = {
    version: 1,
    picks: { [PICK]: { path: video, name: "clip.mp4", size: st.size, mtimeMs: st.mtimeMs } },
  };
  const calls: { url: string; init: RequestInit }[] = [];
  let finish = () => new Response(JSON.stringify({ success: true }));
  const fetchFn = vi.fn(async (url: string | URL | Request, init: RequestInit = {}) => {
    const u = String(url);
    calls.push({ url: u, init });
    if (u === FACEBOOK_OAUTH.tokenUrl) return new Response(JSON.stringify({ access_token: "USER" }));
    if (u === FACEBOOK_OAUTH.pagesUrl)
      return new Response(JSON.stringify({ data: [{ id: "PAGE", access_token: "NEWPT" }] }));
    if (u === START) return new Response(JSON.stringify({ video_id: "V1" }));
    if (u === UPLOAD) {
      await new Response(init.body as BodyInit).arrayBuffer();
      return new Response(JSON.stringify({ success: true }));
    }
    if (u === FINISH) return finish();
    throw new Error(`unexpected ${u}`);
  });
  const deps: FacebookDeps = {
    settings,
    tokens,
    fetch: fetchFn as unknown as typeof fetch,
    now: () => Date.parse("2026-12-05T10:00:00Z"),
    loadPlans: async () => [plan],
    loadPaths: async () => paths,
  };
  const job: Job = {
    id: "p1:facebook",
    planId: "p1",
    platform: "facebook",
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
    paths,
    setFinish: (f: typeof finish) => (finish = f),
  };
}

describe("Facebook runner", () => {
  it("resolves the saved file and uploads a scheduled Reel with the stored Page token", async () => {
    const s = await setup();
    expect(await createFacebookRunner(s.deps).uploadScheduled(s.job)).toEqual({ remoteId: "V1" });
    const up = s.calls.find((c) => c.url === UPLOAD)!;
    expect((up.init.headers as Record<string, string>).Authorization).toBe("OAuth PT");
    const form = s.calls.find((c) => c.url === FINISH)!.init.body as URLSearchParams;
    expect(form.get("video_state")).toBe("SCHEDULED");
  });

  it("needs the owner when not connected, the plan has no file, or the file changed; sends nothing", async () => {
    const a = await setup({ connected: false });
    await expect(createFacebookRunner(a.deps).uploadScheduled(a.job)).rejects.toBeInstanceOf(NeedsUserError);
    const b = await setup({ planFile: false });
    await expect(createFacebookRunner(b.deps).uploadScheduled(b.job)).rejects.toBeInstanceOf(NeedsUserError);
    const c = await setup();
    await writeFile(c.paths.picks[PICK]!.path, "different length now");
    await expect(createFacebookRunner(c.deps).uploadScheduled(c.job)).rejects.toThrow(/changed/);
    for (const s of [a, b, c]) expect(s.calls).toHaveLength(0);
  });

  it("a locked secret store is a retryable error, not Needs you", async () => {
    const s = await setup();
    s.state.up = false;
    const err = await createFacebookRunner(s.deps)
      .uploadScheduled(s.job)
      .catch((e) => e);
    expect(err).toBeInstanceOf(SecretUnavailableError);
    expect(err).not.toBeInstanceOf(NeedsUserError);
    expect(s.calls).toHaveLength(0);
  });

  it("duplicate-safety: after an uncertain finish the same job is never sent again in this run", async () => {
    const s = await setup();
    s.setFinish(() => new Response("x", { status: 500 }));
    const runner = createFacebookRunner(s.deps);
    await expect(runner.uploadScheduled(s.job)).rejects.toBeInstanceOf(AmbiguousError);
    await expect(runner.uploadScheduled(s.job)).rejects.toBeInstanceOf(AmbiguousError);
    expect(s.calls.filter((c) => c.url === UPLOAD)).toHaveLength(1);
    expect(s.calls.filter((c) => c.url === FINISH)).toHaveLength(1);
  });

  it("duplicate-safety: a finished job returns the same Reel instead of uploading again", async () => {
    const s = await setup();
    const runner = createFacebookRunner(s.deps);
    await runner.uploadScheduled(s.job);
    await runner.uploadScheduled(s.job);
    expect(s.calls.filter((c) => c.url === UPLOAD)).toHaveLength(1);
  });

  it("refuses when the plan's time no longer matches the job", async () => {
    const s = await setup();
    await expect(
      createFacebookRunner(s.deps).uploadScheduled({ ...s.job, dueAt: "2026-12-06T18:00:00.000Z" }),
    ).rejects.toThrow(/time changed/);
  });

  it("only YouTube and Facebook are routed; Instagram, X and TikTok keep the not-built answer", async () => {
    const fb = { uploadScheduled: vi.fn(async () => ({ remoteId: "f" })), publishNow: vi.fn() };
    const r = routedRunner({ facebook: fb });
    const job = (platform: Job["platform"]) => ({ id: "a", platform }) as Job;
    expect(await r.uploadScheduled(job("facebook"))).toEqual({ remoteId: "f" });
    for (const p of ["instagram", "x", "tiktok"] as const)
      await expect(r.uploadScheduled(job(p))).rejects.toThrow(/not built/);
  });
});

describe("Facebook secret namespace", () => {
  it("Page token and Page ID live in their own file; settings, YouTube and .env paths cannot reach them", async () => {
    const s = await setup();
    await expect(s.settings.lookup(FACEBOOK_PAGE_TOKEN)).rejects.toThrow(/Unknown setting/);
    await expect(s.tokens.setMany({ META_APP_ID: "x" })).rejects.toThrow(/Unknown setting/);
    expect(SECRET_NAMES).not.toContain(FACEBOOK_PAGE_TOKEN);
    expect(YOUTUBE_SECRET_NAMES).not.toContain(FACEBOOK_PAGE_TOKEN);
    expect(await readFile(join(s.dir, "secrets.json"), "utf8")).not.toContain(FACEBOOK_PAGE_TOKEN);
    expect(await readFile(join(s.dir, "facebook-secrets.json"), "utf8")).not.toContain("PT");
    expect(parseEnv(`${FACEBOOK_PAGE_TOKEN}=abc\n${FACEBOOK_PAGE_ID}=1\nMETA_APP_ID=ok`)).toEqual({
      META_APP_ID: "ok",
    });
    expect(() => parseSecretValues({ [FACEBOOK_PAGE_TOKEN]: "t" })).toThrow();
    expect(() => secretNameArg(FACEBOOK_PAGE_TOKEN)).toThrow();
    expect(() => secretNameArg("META_APP_SECRET")).not.toThrow();
  });
});

describe("FacebookAuth", () => {
  const loop = (code: Promise<string> = Promise.resolve("CODE")) => {
    const l = { redirectUri: "http://127.0.0.1:5555/oauth/callback", code, close: vi.fn() };
    code.catch(() => undefined);
    return { l, start: vi.fn(async (_o: { state: string }) => l) };
  };

  it("builds the address itself, checks state through the loopback, stores only the Page token and ID", async () => {
    const s = await setup({ connected: false });
    const { l, start } = loop();
    const opened: string[] = [];
    const auth = new FacebookAuth({
      ...s.deps,
      startLoopback: start,
      openExternal: async (u) => void opened.push(u),
    });
    expect(await auth.status()).toEqual({ state: "not_connected", connecting: false });
    expect(await auth.connect()).toEqual({ state: "connected", connecting: false });
    const u = new URL(opened[0]!);
    expect(u.origin).toBe("https://www.facebook.com");
    expect(u.searchParams.get("redirect_uri")).toBe(l.redirectUri);
    expect(start.mock.calls[0]![0]!.state).toBe(u.searchParams.get("state"));
    expect(await s.tokens.lookup(FACEBOOK_PAGE_TOKEN)).toEqual({ state: "value", value: "NEWPT" });
    expect(await s.tokens.lookup(FACEBOOK_PAGE_ID)).toEqual({ state: "value", value: "PAGE" });
    expect(l.close).toHaveBeenCalled();
    expect(await readFile(join(s.dir, "facebook-secrets.json"), "utf8")).not.toContain("NEWPT");
  });

  it("asks for the App ID and Page ID first and never opens a browser without them", async () => {
    const s = await setup({ connected: false, app: false });
    const open = vi.fn();
    const auth = new FacebookAuth({ ...s.deps, openExternal: open });
    await expect(auth.connect()).rejects.toBeInstanceOf(NeedsUserError);
    expect(open).not.toHaveBeenCalled();
  });

  it("allows only one sign-in at a time", async () => {
    const s = await setup({ connected: false });
    let release!: (c: string) => void;
    const { start } = loop(new Promise<string>((r) => (release = r)));
    const auth = new FacebookAuth({ ...s.deps, startLoopback: start, openExternal: async () => {} });
    const first = auth.connect();
    await expect(auth.connect()).rejects.toThrow(/already open/);
    release("C");
    await first;
  });

  it("stores nothing when sign-in is denied; reports unavailable (not absent) when locked; disconnect clears both", async () => {
    const s = await setup({ connected: false });
    const { start } = loop(Promise.reject(new Error("denied")));
    const auth = new FacebookAuth({ ...s.deps, startLoopback: start, openExternal: async () => {} });
    await expect(auth.connect()).rejects.toThrow("denied");
    expect((await s.tokens.lookup(FACEBOOK_PAGE_TOKEN)).state).toBe("absent");
    await s.tokens.setMany({ [FACEBOOK_PAGE_TOKEN]: "PT", [FACEBOOK_PAGE_ID]: "PAGE" });
    s.state.up = false;
    expect((await auth.status()).state).toBe("unavailable");
    s.state.up = true;
    expect((await auth.disconnect()).state).toBe("not_connected");
    expect((await s.tokens.lookup(FACEBOOK_PAGE_ID)).state).toBe("absent");
  });
});

describe("runner registry", () => {
  it("every runner registered in routedRunner has a runner test", async () => {
    const index = await readFile(join(__dirname, "index.ts"), "utf8");
    const block = /routedRunner\(\{([\s\S]*?)\}\)/.exec(index)?.[1] ?? "";
    const created = [...block.matchAll(/create(\w+)Runner\(/g)].map((m) => m[1]!.toLowerCase());
    expect(created.sort()).toEqual(["facebook", "youtube"]);
    for (const name of created) {
      const test = await readFile(join(__dirname, `${name}.test.ts`), "utf8");
      expect(test).toMatch(new RegExp(`create${name}Runner`, "i"));
      expect(test).toMatch(/uploadScheduled/);
    }
  });
});
