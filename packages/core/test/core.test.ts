import { describe, expect, it, vi } from "vitest";
import { authedFetch } from "../src/http";
import { mkdtemp, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  EnvFileTokenStore,
  KickAdapter,
  TwitchAdapter,
  XManualAdapter,
  RumbleManualAdapter,
  YouTubeAdapter,
  planForDate,
  refreshingTokens,
  runPlan,
  zonedToUtc,
  type DailyTemplate,
  type PlatformAdapter,
  type StreamPlan,
  type TokenProvider,
} from "../src";

const tokens: TokenProvider = { get: async () => "tok" };

const plan: StreamPlan = {
  id: "2026-12-03",
  title: "Dev Stream",
  description: "desc",
  startAt: new Date("2026-12-03T20:00:00Z"),
  durationMin: 120,
  timezone: "UTC",
  tags: ["dev"],
  categories: { youtube: "28", twitch: "509670", kick: "15" },
  platforms: ["youtube", "twitch", "kick", "x"],
};

interface Call {
  method: string;
  url: string;
  body?: string;
}

function mockFetch(routes: Record<string, unknown>) {
  const calls: Call[] = [];
  const fn = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
    const u = String(url);
    const method = init?.method ?? "GET";
    calls.push({ method, url: u, body: typeof init?.body === "string" ? init.body : undefined });
    const key = Object.keys(routes).find((k) => `${method} ${u}`.includes(k));
    if (!key) return new Response("no route", { status: 500 });
    const value = routes[key];
    return value === null
      ? new Response(null, { status: 204 })
      : new Response(JSON.stringify(value), { status: 200 });
  });
  return { fn: fn as unknown as typeof fetch, calls };
}

describe("YouTubeAdapter", () => {
  it("reuses the stream, creates and binds the broadcast, uploads the thumbnail", async () => {
    const { fn, calls } = mockFetch({
      "GET https://www.googleapis.com/youtube/v3/liveStreams": {
        items: [{ id: "s1", cdn: { ingestionInfo: { streamName: "key123", ingestionAddress: "rtmp://x" } } }],
      },
      "POST https://www.googleapis.com/youtube/v3/liveBroadcasts?": { id: "b1" },
      "POST https://www.googleapis.com/youtube/v3/liveBroadcasts/bind": { id: "b1" },
      "thumbnails/set": {},
    });
    const res = await new YouTubeAdapter(tokens, fn).schedule({
      ...plan,
      thumbnail: { data: new Uint8Array([1]), mimeType: "image/png" },
    });
    expect(res).toMatchObject({ status: "scheduled", ref: "b1", streamKey: "key123" });
    expect(res.fields.thumbnail).toBe("ok");
    expect(calls.map((c) => c.url)).toEqual([
      expect.stringContaining("/liveStreams?part=id"),
      expect.stringContaining("/liveBroadcasts?part=snippet"),
      expect.stringContaining("/liveBroadcasts/bind?part=id&id=b1&streamId=s1"),
      expect.stringContaining("thumbnails/set?videoId=b1"),
    ]);
    const body = JSON.parse(calls[1].body!);
    expect(body.snippet).toMatchObject({
      title: "Dev Stream",
      scheduledStartTime: "2026-12-03T20:00:00.000Z",
      categoryId: "28",
    });
  });

  it("keeps the schedule when only the thumbnail fails", async () => {
    const { fn } = mockFetch({
      "GET https://www.googleapis.com/youtube/v3/liveStreams": {
        items: [{ id: "s1", cdn: { ingestionInfo: { streamName: "k", ingestionAddress: "a" } } }],
      },
      "POST https://www.googleapis.com/youtube/v3/liveBroadcasts?": { id: "b1" },
      bind: {},
    });
    const res = await new YouTubeAdapter(tokens, fn).schedule({
      ...plan,
      thumbnail: { data: new Uint8Array([1]), mimeType: "image/png" },
    });
    expect(res.status).toBe("scheduled");
    expect(res.fields.thumbnail).toBe("error");
  });
});

describe("TwitchAdapter", () => {
  const opts = { clientId: "cid" };

  it("creates a weekly segment when none exists", async () => {
    const { fn, calls } = mockFetch({
      "GET https://api.twitch.tv/helix/users": { data: [{ id: "42" }] },
      "GET https://api.twitch.tv/helix/schedule": { data: { segments: [] } },
      "POST https://api.twitch.tv/helix/schedule/segment": { data: {} },
    });
    const res = await new TwitchAdapter(tokens, opts, fn).schedule(plan);
    expect(res.status).toBe("scheduled");
    const post = calls.find((c) => c.method === "POST")!;
    expect(JSON.parse(post.body!)).toMatchObject({
      is_recurring: true,
      duration: 120,
      category_id: "509670",
    });
  });

  it("skips creation when the weekly slot already exists", async () => {
    const { fn, calls } = mockFetch({
      "GET https://api.twitch.tv/helix/users": { data: [{ id: "42" }] },
      "GET https://api.twitch.tv/helix/schedule": {
        data: { segments: [{ start_time: "2026-12-10T20:00:00Z", is_recurring: true }] },
      },
    });
    const res = await new TwitchAdapter(tokens, opts, fn).schedule(plan);
    expect(res.message).toBe("Segment already existed");
    expect(calls.some((c) => c.method === "POST")).toBe(false);
  });

  it("patches channel info and returns the stream key", async () => {
    const { fn, calls } = mockFetch({
      "GET https://api.twitch.tv/helix/users": { data: [{ id: "42" }] },
      "PATCH https://api.twitch.tv/helix/channels": null,
      "GET https://api.twitch.tv/helix/streams/key": { data: [{ stream_key: "live_abc" }] },
    });
    const res = await new TwitchAdapter(tokens, opts, fn).apply({ ...plan, tags: ["dev tools"] });
    expect(res.streamKey).toBe("live_abc");
    const patch = calls.find((c) => c.method === "PATCH")!;
    expect(JSON.parse(patch.body!)).toEqual({ title: "Dev Stream", game_id: "509670", tags: ["devtools"] });
  });
});

describe("KickAdapter", () => {
  it("defers scheduling and patches the channel at start", async () => {
    const { fn, calls } = mockFetch({ "PATCH https://api.kick.com/public/v1/channels": null });
    const adapter = new KickAdapter(tokens, fn, "sk_1");
    expect((await adapter.schedule()).status).toBe("deferred");
    const res = await adapter.apply(plan);
    expect(res).toMatchObject({ status: "applied", streamKey: "sk_1" });
    expect(JSON.parse(calls[0].body!)).toEqual({
      stream_title: "Dev Stream",
      category_id: 15,
      custom_tags: ["dev"],
    });
  });
});

describe("XManualAdapter", () => {
  it("returns clipboard text and the stored key", async () => {
    const res = await new XManualAdapter("xk").apply(plan);
    expect(res).toMatchObject({ status: "manual", streamKey: "xk", clipboard: "Dev Stream\n\ndesc" });
  });
});

describe("RumbleManualAdapter", () => {
  it("returns clipboard text, the stored key and server URL, and never claims native scheduling", async () => {
    const res = await new RumbleManualAdapter("rk", "rtmp://example.invalid/live").schedule(plan);
    expect(res).toMatchObject({
      platform: "rumble",
      status: "manual",
      streamKey: "rk",
      serverUrl: "rtmp://example.invalid/live",
      clipboard: "Dev Stream\n\ndesc",
    });
    expect(Object.values(res.fields).every((f) => f === "manual")).toBe(true);
  });
});

describe("runPlan", () => {
  it("isolates failures and reports missing adapters", async () => {
    const boom: PlatformAdapter = {
      id: "youtube",
      schedule: async () => {
        throw new Error("quota");
      },
      apply: async () => ({ platform: "youtube", status: "applied", fields: {} }),
    };
    const res = await runPlan({ youtube: boom, x: new XManualAdapter() }, plan, "schedule");
    expect(res.map((r) => `${r.platform}:${r.status}`)).toEqual([
      "youtube:error",
      "twitch:error",
      "kick:error",
      "x:manual",
    ]);
    expect(res[0].message).toBe("quota");
  });

  it("reports non-Error throws as text", async () => {
    const odd: PlatformAdapter = {
      id: "youtube",
      schedule: async () => {
        throw "plain string";
      },
      apply: async () => ({ platform: "youtube", status: "applied", fields: {} }),
    };
    const res = await runPlan({ youtube: odd }, { ...plan, platforms: ["youtube"] }, "schedule");
    expect(res[0].message).toBe("plain string");
  });
});

describe("EnvFileTokenStore", () => {
  it("rejects keys that are not plain env names", () => {
    expect(() => new EnvFileTokenStore("/tmp/x", "A.*")).toThrow(/Invalid env key/);
  });
});

describe("refreshingTokens", () => {
  it("refreshes, caches, and writes back a rotated refresh token", async () => {
    const dir = await mkdtemp(join(tmpdir(), "sh-"));
    const envPath = join(dir, ".env");
    await writeFile(envPath, "A=1\nKICK_REFRESH_TOKEN=old\nB=2\n");
    const store = new EnvFileTokenStore(envPath, "KICK_REFRESH_TOKEN");
    const { fn, calls } = mockFetch({
      "POST https://id.kick.com/oauth/token": {
        access_token: "new",
        refresh_token: "rotated",
        expires_in: 3600,
      },
    });
    const provider = refreshingTokens({
      fetch: fn,
      tokenUrl: "https://id.kick.com/oauth/token",
      clientId: "c",
      clientSecret: "s",
      store,
    });
    expect(await provider.get()).toBe("new");
    expect(await provider.get()).toBe("new");
    expect(calls).toHaveLength(1);
    expect(calls[0].body).toBeUndefined(); // URLSearchParams body is not a string
    expect(await readFile(envPath, "utf8")).toBe("A=1\nKICK_REFRESH_TOKEN=rotated\nB=2\n");
  });
});

describe("planForDate", () => {
  const template: DailyTemplate = {
    titlePattern: "Dev Stream – {weekday} {date}",
    description: "d",
    time: "20:00",
    timezone: "Europe/Lisbon",
    durationMin: 120,
    days: [1, 2, 3, 4, 5],
    tags: [],
    categories: {},
    platforms: ["x"],
  };

  it("expands title variables and converts local time to UTC (winter and summer)", () => {
    expect(planForDate(template, "2026-12-03")!.title).toBe("Dev Stream – Thursday 2026-12-03");
    expect(zonedToUtc("2026-12-03", "20:00", "Europe/Lisbon").toISOString()).toBe("2026-12-03T20:00:00.000Z");
    expect(zonedToUtc("2026-07-03", "20:00", "Europe/Lisbon").toISOString()).toBe("2026-07-03T19:00:00.000Z");
  });

  it("skips non-template days and overridden skips", () => {
    expect(planForDate(template, "2026-12-05")).toBeNull();
    expect(planForDate(template, "2026-12-03", { skip: true })).toBeNull();
    expect(planForDate(template, "2026-12-03", { title: "Special {date}" })!.title).toBe(
      "Special 2026-12-03",
    );
  });

  it("expands {topic}, preferring the day override", () => {
    const t = { ...template, titlePattern: "Dev {topic}", topic: "Rust" };
    expect(planForDate(t, "2026-12-03")!.title).toBe("Dev Rust");
    expect(planForDate(t, "2026-12-03", { topic: "Go" })!.title).toBe("Dev Go");
    expect(planForDate({ ...template, titlePattern: "Dev {topic}" }, "2026-12-03")!.title).toBe("Dev ");
  });
});

describe("authedFetch timeout", () => {
  const tokens = { get: async () => "t" };
  const hanging = ((_url: string, init?: RequestInit) =>
    new Promise((_resolve, reject) => {
      init?.signal?.addEventListener("abort", () => reject(init.signal!.reason));
    })) as unknown as typeof fetch;

  it("aborts a request that never answers", async () => {
    await expect(authedFetch(hanging, tokens, "https://x.test", {}, {}, 20)).rejects.toThrow();
  });

  it("passes a 30 s timeout signal by default", async () => {
    let signal: AbortSignal | undefined;
    const fn = (async (_u: string, init?: RequestInit) => {
      signal = init?.signal ?? undefined;
      return new Response("{}");
    }) as unknown as typeof fetch;
    await authedFetch(fn, tokens, "https://x.test");
    expect(signal).toBeInstanceOf(AbortSignal);
    expect(signal!.aborted).toBe(false);
  });
});
