import { describe, expect, it, vi } from "vitest";
import { ApiError, authedFetch, isHttpsHost, redact, type Fetch } from "../src/http";
import { AmbiguousError, NeedsUserError, createJobs, tick } from "../src/scheduler";
import {
  buildAuthUrl,
  createPkce,
  createState,
  exchangeCode,
  stateMatches,
  GOOGLE_OAUTH,
} from "../src/oauth";
import { InvalidGrantError, NotConnectedError, refreshingTokens, type TokenStore } from "../src/tokens";
import { YOUTUBE_INIT_URL, uploadYouTubeVideo, videoMimeType } from "../src/youtube-upload";
import { createHash } from "node:crypto";

const SESSION = "https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&upload_id=abc";
const PUBLISH = "2026-12-05T18:00:00.000Z";
const json = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers });

type Call = { url: string; init: RequestInit };
function fakeFetch(handler: (c: Call, n: number) => Response | Promise<Response>) {
  const calls: Call[] = [];
  const fn = vi.fn(async (url: string | URL | Request, init: RequestInit = {}) => {
    const c = { url: String(url), init };
    calls.push(c);
    return handler(c, calls.length);
  }) as unknown as Fetch & { mock: unknown };
  return { fn: fn as Fetch, calls };
}

const input = (over = {}) => ({
  title: "T",
  description: "D",
  tags: ["a"],
  publishAt: PUBLISH,
  file: { size: 5, mimeType: "video/mp4", body: new Blob(["12345"]) },
  ...over,
});
const goodVideo = { id: "vid1", status: { privacyStatus: "private", publishAt: "2026-12-05T18:00:00Z" } };
const tokens = { get: vi.fn(async () => "AT") };

function happy(over: { init?: Response; put?: Response } = {}) {
  return fakeFetch((c) =>
    c.url === YOUTUBE_INIT_URL
      ? (over.init ?? new Response("", { status: 200, headers: { Location: SESSION } }))
      : (over.put ?? json(goodVideo)),
  );
}

describe("YouTube uploader", () => {
  it("starts a resumable session as private + publishAt, then sends the file once and verifies the answer", async () => {
    const { fn, calls } = happy();
    await expect(uploadYouTubeVideo({ fetch: fn, tokens }, input())).resolves.toEqual({ remoteId: "vid1" });
    expect(calls.map((c) => c.init.method)).toEqual(["POST", "PUT"]);
    const body = JSON.parse(String(calls[0]!.init.body));
    expect(body.status).toEqual({ privacyStatus: "private", publishAt: PUBLISH });
    expect(body.snippet).toEqual({ title: "T", description: "D", tags: ["a"] });
    const h = calls[0]!.init.headers as Record<string, string>;
    expect(h["X-Upload-Content-Length"]).toBe("5");
    expect(h.Authorization).toBe("Bearer AT");
    expect(calls[1]!.url).toBe(SESSION);
  });

  it("refreshes the token once on a 401 from the session request", async () => {
    let n = 0;
    const t = { get: vi.fn(async (force?: boolean) => (force ? "NEW" : "OLD")) };
    const { fn, calls } = fakeFetch((c) => {
      if (c.url !== YOUTUBE_INIT_URL) return json(goodVideo);
      return ++n === 1
        ? new Response("no", { status: 401 })
        : new Response("", { headers: { Location: SESSION } });
    });
    await uploadYouTubeVideo({ fetch: fn, tokens: t }, input());
    expect((calls[1]!.init.headers as Record<string, string>).Authorization).toBe("Bearer NEW");
    expect(t.get).toHaveBeenCalledWith(true);
  });

  it.each([
    [
      "not private",
      { id: "v", status: { privacyStatus: "public", publishAt: PUBLISH } },
      /not private|public/,
    ],
    ["no publishAt echoed", { id: "v", status: { privacyStatus: "private" } }, /scheduled time/],
    [
      "different time",
      { id: "v", status: { privacyStatus: "private", publishAt: "2026-12-06T18:00:00Z" } },
      /scheduled time/,
    ],
    ["no id", { status: { privacyStatus: "private", publishAt: PUBLISH } }, /did not say which video/],
  ])("treats a response that is %s as ambiguous (Needs you)", async (_n, body, msg) => {
    const { fn } = happy({ put: json(body) });
    const err = await uploadYouTubeVideo({ fetch: fn, tokens }, input()).catch((e) => e);
    expect(err).toBeInstanceOf(AmbiguousError);
    expect(err.message).toMatch(msg);
  });

  it("maps failures before the file is sent to safe errors, without response bodies", async () => {
    const run = (r: Response) =>
      uploadYouTubeVideo({ fetch: happy({ init: r }).fn, tokens }, input()).catch((e) => e);
    const e403 = await run(new Response("quotaExceeded SECRETBODY", { status: 403 }));
    expect(e403).toBeInstanceOf(NeedsUserError);
    expect(e403.message).not.toContain("SECRETBODY");
    expect(await run(new Response("x", { status: 401 }))).toBeInstanceOf(NeedsUserError);
    expect(await run(new Response("x", { status: 400 }))).toBeInstanceOf(NeedsUserError);
    const e503 = await run(new Response("x", { status: 503 }));
    expect(e503).not.toBeInstanceOf(NeedsUserError);
    expect(e503).not.toBeInstanceOf(AmbiguousError);
    expect(await run(new Response("", { status: 200 }))).not.toBeInstanceOf(AmbiguousError);
  });

  it("a network error before anything was sent is a plain retryable error", async () => {
    const fn = vi.fn(async () => Promise.reject(new TypeError("fetch failed"))) as unknown as Fetch;
    const err = await uploadYouTubeVideo({ fetch: fn, tokens }, input()).catch((e) => e);
    expect(err).not.toBeInstanceOf(AmbiguousError);
    expect(err).not.toBeInstanceOf(NeedsUserError);
  });

  it("maps a login problem to Needs you: no token and invalid_grant", async () => {
    for (const e of [new NotConnectedError(), new InvalidGrantError()]) {
      const t = { get: async () => Promise.reject(e) };
      const err = await uploadYouTubeVideo({ fetch: happy().fn, tokens: t }, input()).catch((x) => x);
      expect(err).toBeInstanceOf(NeedsUserError);
    }
    const t = { get: async () => Promise.reject(new Error("keystore busy")) };
    const err = await uploadYouTubeVideo({ fetch: happy().fn, tokens: t }, input()).catch((x) => x);
    expect(err.message).toBe("keystore busy");
    expect(err).not.toBeInstanceOf(NeedsUserError);
  });

  it("failures after the file was sent are never a blind retry", async () => {
    for (const put of [new Response("x", { status: 500 }), new Response("x", { status: 503 })]) {
      const err = await uploadYouTubeVideo({ fetch: happy({ put }).fn, tokens }, input()).catch((e) => e);
      expect(err).toBeInstanceOf(AmbiguousError);
    }
    const dropped = fakeFetch((c) =>
      c.url === YOUTUBE_INIT_URL
        ? new Response("", { headers: { Location: SESSION } })
        : Promise.reject(new TypeError("reset")),
    ).fn;
    expect(await uploadYouTubeVideo({ fetch: dropped, tokens }, input()).catch((e) => e)).toBeInstanceOf(
      AmbiguousError,
    );
    const refused = await uploadYouTubeVideo(
      { fetch: happy({ put: new Response("x", { status: 400 }) }).fn, tokens },
      input(),
    ).catch((e) => e);
    expect(refused).toBeInstanceOf(NeedsUserError);
  });

  it("refuses to send the bearer to a session address that is not https on a Google host", async () => {
    for (const loc of [
      "http://www.googleapis.com/x",
      "https://evil.example/x",
      "https://googleapis.com.evil.example/x",
    ]) {
      const { fn, calls } = happy({ init: new Response("", { headers: { Location: loc } }) });
      const err = await uploadYouTubeVideo({ fetch: fn, tokens }, input()).catch((e) => e);
      expect(err).toBeInstanceOf(NeedsUserError);
      expect(calls).toHaveLength(1);
    }
  });

  it("duplicate-safety: an uncertain upload leaves the job in Needs you and is not repeated by the scheduler", async () => {
    const { fn, calls } = happy({ put: new Response("x", { status: 502 }) });
    const runner = {
      uploadScheduled: async () => uploadYouTubeVideo({ fetch: fn, tokens }, input()),
      publishNow: async () => ({ remoteId: "" }),
    };
    const now = new Date("2026-12-05T10:00:00Z");
    const jobs = createJobs("p", ["youtube"], PUBLISH, now);
    const first = await tick(
      jobs,
      () => now,
      runner,
      async () => {},
    );
    expect(first[0]!.state).toBe("needs_user");
    await tick(
      first,
      () => new Date(now.getTime() + 3600_000),
      runner,
      async () => {},
    );
    expect(calls.filter((c) => c.init.method === "PUT")).toHaveLength(1);
  });

  it("knows the allowed video types", () => {
    expect(videoMimeType("a.MP4")).toBe("video/mp4");
    expect(videoMimeType("a.exe")).toBeUndefined();
  });
});

describe("OAuth helpers", () => {
  it("PKCE is S256 of a random verifier and state is random", () => {
    const a = createPkce();
    expect(a.method).toBe("S256");
    expect(a.challenge).toBe(createHash("sha256").update(a.verifier).digest("base64url"));
    expect(createPkce().verifier).not.toBe(a.verifier);
    expect(createState()).not.toBe(createState());
    expect(createState().length).toBeGreaterThanOrEqual(40);
  });

  it("builds the sign-in URL with only the upload scope", () => {
    const u = new URL(
      buildAuthUrl({
        clientId: "cid",
        redirectUri: "http://127.0.0.1:1/oauth/callback",
        state: "s",
        challenge: "c",
      }),
    );
    expect(u.origin + u.pathname).toBe(GOOGLE_OAUTH.authUrl);
    expect(u.searchParams.get("scope")).toBe("https://www.googleapis.com/auth/youtube.upload");
    expect(u.searchParams.get("code_challenge_method")).toBe("S256");
    expect(u.searchParams.get("state")).toBe("s");
  });

  it("compares state in constant time and rejects a missing or different one", () => {
    expect(stateMatches("abc", "abc")).toBe(true);
    expect(stateMatches("abc", "abd")).toBe(false);
    expect(stateMatches("abc", "abcd")).toBe(false);
    expect(stateMatches("abc", null)).toBe(false);
  });

  const ok = (scope: unknown = GOOGLE_OAUTH.scope, refresh: unknown = "RT") =>
    fakeFetch(() =>
      json({
        access_token: "AT",
        refresh_token: refresh === null ? undefined : refresh,
        scope: scope === null ? undefined : scope,
      }),
    );
  const ex = (f: Fetch) =>
    exchangeCode(f, {
      clientId: "c",
      clientSecret: "s",
      code: "CODE",
      verifier: "VER",
      redirectUri: "http://127.0.0.1:9/oauth/callback",
    });

  it("exchanges the code with the verifier, returns only the refresh token", async () => {
    const { fn, calls } = ok();
    expect(await ex(fn)).toEqual({ refreshToken: "RT" });
    const form = calls[0]!.init.body as URLSearchParams;
    expect(form.get("code_verifier")).toBe("VER");
    expect(form.get("grant_type")).toBe("authorization_code");
    expect(calls[0]!.url).toBe(GOOGLE_OAUTH.tokenUrl);
  });

  it("rejects a response without a refresh token or without the upload scope", async () => {
    await expect(ex(ok(GOOGLE_OAUTH.scope, null).fn)).rejects.toThrow(/refresh token/);
    await expect(ex(ok("openid").fn)).rejects.toThrow(/permission/);
    await expect(ex(ok(null).fn)).rejects.toThrow(/permission/);
  });

  it("an error body never carries a token into the error message", async () => {
    const f = fakeFetch(
      () => new Response('{"error":"x","refresh_token":"LEAKME","access_token":"LEAKME2"}', { status: 400 }),
    );
    const err = await ex(f.fn).catch((e) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect(err.message).not.toMatch(/LEAKME/);
  });
});

describe("token refresh", () => {
  const store = (rt: string | null = "RT") => {
    const s: { rt: string | undefined; clears: number } = { rt: rt ?? undefined, clears: 0 };
    const impl: TokenStore = {
      getRefreshToken: async () => s.rt,
      setRefreshToken: async (t) => void (s.rt = t),
      clearRefreshToken: async () => {
        s.rt = undefined;
        s.clears++;
      },
    };
    return { s, impl };
  };

  it("caches the access token in memory until near expiry (fake clock), then refreshes", async () => {
    let t = 0;
    const { impl } = store();
    const { fn, calls } = fakeFetch(() => json({ access_token: `AT${calls.length}`, expires_in: 3600 }));
    const p = refreshingTokens({
      fetch: fn,
      tokenUrl: "https://t",
      clientId: "c",
      store: impl,
      now: () => t,
    });
    expect(await p.get()).toBe("AT1");
    t = 3000_000;
    expect(await p.get()).toBe("AT1");
    t = 3580_000;
    expect(await p.get()).toBe("AT2");
    expect(await p.get(true)).toBe("AT3");
  });

  it("invalid_grant deletes the stored token and is a typed, non-retryable error", async () => {
    const { s, impl } = store();
    const { fn } = fakeFetch(() => new Response('{"error":"invalid_grant"}', { status: 400 }));
    const p = refreshingTokens({ fetch: fn, tokenUrl: "https://t", clientId: "c", store: impl });
    await expect(p.get()).rejects.toBeInstanceOf(InvalidGrantError);
    expect(s.rt).toBeUndefined();
    expect(s.clears).toBe(1);
  });

  it("no refresh token means not connected; a malformed answer is an error", async () => {
    const p = refreshingTokens({
      fetch: fakeFetch(() => json({})).fn,
      tokenUrl: "https://t",
      clientId: "c",
      store: store(null).impl,
    });
    await expect(p.get()).rejects.toBeInstanceOf(NotConnectedError);
    const q = refreshingTokens({
      fetch: fakeFetch(() => json({ expires_in: 1 })).fn,
      tokenUrl: "https://t",
      clientId: "c",
      store: store().impl,
    });
    await expect(q.get()).rejects.toThrow(/access token/);
  });
});

describe("http guards and redaction", () => {
  it("authedFetch refuses to send credentials to a non-allowed address before any request", async () => {
    const { fn, calls } = fakeFetch(() => json({}));
    await expect(
      authedFetch(fn, tokens, "https://evil.example/", {}, {}, 1000, ["googleapis.com"]),
    ).rejects.toThrow(/Refusing/);
    expect(calls).toHaveLength(0);
  });

  it("isHttpsHost accepts only https on the host or a subdomain, with no credentials", () => {
    const h = ["googleapis.com"];
    expect(isHttpsHost("https://www.googleapis.com/x", h)).toBe(true);
    expect(isHttpsHost("http://www.googleapis.com/x", h)).toBe(false);
    expect(isHttpsHost("https://evilgoogleapis.com/x", h)).toBe(false);
    expect(isHttpsHost("https://u:p@www.googleapis.com/x", h)).toBe(false);
    expect(isHttpsHost("nonsense", h)).toBe(false);
  });

  it("ApiError messages redact tokens in the body", () => {
    const e = new ApiError(400, '{"refresh_token":"SEKRET","error":"x"} Authorization: Bearer SEKRET2');
    expect(e.message).not.toMatch(/SEKRET/);
    expect(e.body).toContain("SEKRET");
  });

  it("redact removes OAuth query values", () => {
    expect(redact("GET /cb?code=4%2Fabc&state=xyz&scope=s")).not.toMatch(/4%2Fabc|xyz/);
  });
});
