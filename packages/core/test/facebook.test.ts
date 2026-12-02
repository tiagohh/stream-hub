import { describe, expect, it, vi } from "vitest";
import { ApiError, redact, type Fetch } from "../src/http";
import { AmbiguousError, NeedsUserError } from "../src/scheduler";
import { NotConnectedError } from "../src/tokens";
import {
  FACEBOOK_OAUTH,
  buildFacebookAuthUrl,
  exchangeFacebookCode,
  fetchPageToken,
} from "../src/facebook-oauth";
import {
  facebookReelsUrl,
  facebookUploadUrl,
  uploadFacebookReel,
  FACEBOOK_MIN_LEAD_SECONDS,
} from "../src/facebook-reels";

const PUBLISH = "2026-12-05T18:00:00.000Z";
const UNIX = Date.parse(PUBLISH) / 1000;
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
const START = `${facebookReelsUrl("PAGE")}?upload_phase=start`;
const UPLOAD = facebookUploadUrl("V1");

type Call = { url: string; init: RequestInit };
function fakeFetch(handler: (c: Call) => Response | Promise<Response>) {
  const calls: Call[] = [];
  const fn = (async (url: string | URL | Request, init: RequestInit = {}) => {
    const c = { url: String(url), init };
    calls.push(c);
    return handler(c);
  }) as Fetch;
  return { fn, calls };
}

const input = (over = {}) => ({
  pageId: "PAGE",
  title: "T",
  description: "D",
  publishAt: PUBLISH,
  file: { size: 5, mimeType: "video/mp4", body: new Blob(["12345"]) },
  ...over,
});
const tokens = { get: vi.fn(async () => "PT") };

function happy(over: { start?: Response; up?: Response; fin?: Response } = {}) {
  return fakeFetch((c) =>
    c.url === START
      ? (over.start ?? json({ video_id: "V1" }))
      : c.url === UPLOAD
        ? (over.up ?? json({ success: true }))
        : (over.fin ?? json({ success: true })),
  );
}

describe("Facebook Reels uploader", () => {
  it("starts, uploads the bytes once to rupload, then finishes with SCHEDULED and a Unix time", async () => {
    const { fn, calls } = happy();
    await expect(uploadFacebookReel({ fetch: fn, tokens }, input())).resolves.toEqual({ remoteId: "V1" });
    expect(calls.map((c) => c.url)).toEqual([START, UPLOAD, facebookReelsUrl("PAGE")]);
    const h = calls[1]!.init.headers as Record<string, string>;
    expect(h.offset).toBe("0");
    expect(h.file_size).toBe("5");
    const form = calls[2]!.init.body as URLSearchParams;
    expect(Object.fromEntries(form)).toMatchObject({
      upload_phase: "finish",
      video_id: "V1",
      title: "T",
      description: "D",
      video_state: "SCHEDULED",
      scheduled_publish_time: String(UNIX),
    });
  });

  it("refuses a time closer than the (unverified) minimum lead before sending anything", async () => {
    const { fn, calls } = happy();
    const now = Date.parse(PUBLISH) - (FACEBOOK_MIN_LEAD_SECONDS - 1) * 1000;
    await expect(uploadFacebookReel({ fetch: fn, tokens }, input({ nowMs: now }))).rejects.toBeInstanceOf(
      NeedsUserError,
    );
    expect(calls).toHaveLength(0);
  });

  it("never sends a token to a host outside the allowlist, even for an untrusted video id", async () => {
    const { fn, calls } = happy({ start: json({ video_id: "../evil.example/x" }) });
    await expect(uploadFacebookReel({ fetch: fn, tokens }, input())).rejects.toBeInstanceOf(NeedsUserError);
    expect(calls).toHaveLength(1);
    await expect(
      uploadFacebookReel({ fetch: fn, tokens }, input({ pageId: "a/b?x=1" })),
    ).rejects.toBeInstanceOf(NeedsUserError);
    expect(calls).toHaveLength(1);
  });

  it.each([
    [401, NeedsUserError],
    [403, NeedsUserError],
    [429, Error],
    [500, Error],
  ])("a %i while starting is safe: nothing was uploaded", async (s, kind) => {
    const { fn, calls } = happy({ start: new Response("no", { status: s }) });
    const err = await uploadFacebookReel({ fetch: fn, tokens }, input()).catch((e) => e);
    expect(err).toBeInstanceOf(kind);
    expect(err).not.toBeInstanceOf(AmbiguousError);
    expect(calls.every((c) => c.url !== UPLOAD)).toBe(true);
  });

  it("a missing login is a Needs-you error, not a retry", async () => {
    const t = {
      get: vi.fn(async () => {
        throw new NotConnectedError();
      }),
    };
    await expect(uploadFacebookReel({ fetch: happy().fn, tokens: t }, input())).rejects.toBeInstanceOf(
      NeedsUserError,
    );
  });

  it("a broken connection or a 5xx during the upload is uncertain and is not retried", async () => {
    const a = happy({ up: new Response("x", { status: 502 }) });
    await expect(uploadFacebookReel({ fetch: a.fn, tokens }, input())).rejects.toBeInstanceOf(AmbiguousError);
    const b = fakeFetch((c) => {
      if (c.url === START) return json({ video_id: "V1" });
      throw new TypeError("socket closed");
    });
    await expect(uploadFacebookReel({ fetch: b.fn, tokens }, input())).rejects.toBeInstanceOf(AmbiguousError);
    expect(b.calls.filter((c) => c.url === UPLOAD)).toHaveLength(1);
  });

  it("an unclear or failed finish is uncertain and sent only once; an explicit refusal needs the owner", async () => {
    for (const fin of [json({}), new Response("x", { status: 500 }), new Response("not json")]) {
      const { fn, calls } = happy({ fin });
      await expect(uploadFacebookReel({ fetch: fn, tokens }, input())).rejects.toBeInstanceOf(AmbiguousError);
      expect(calls.filter((c) => c.url === facebookReelsUrl("PAGE"))).toHaveLength(1);
    }
    const { fn } = happy({ fin: new Response("no", { status: 403 }) });
    const err = await uploadFacebookReel({ fetch: fn, tokens }, input()).catch((e) => e);
    expect(err).toBeInstanceOf(NeedsUserError);
  });

  it("messages never carry a response body", async () => {
    const { fn } = happy({ fin: new Response('{"access_token":"LEAKME"}', { status: 400 }) });
    const err = await uploadFacebookReel({ fetch: fn, tokens }, input()).catch((e) => e);
    expect(err.message).not.toMatch(/LEAKME/);
  });
});

describe("Facebook sign-in helpers (all Meta details unverified)", () => {
  it("builds the dialog address with state, the sample's three permissions and no PKCE", () => {
    const u = new URL(
      buildFacebookAuthUrl({ appId: "APP", redirectUri: "http://127.0.0.1:1/oauth/callback", state: "s" }),
    );
    expect(u.origin + u.pathname).toBe(FACEBOOK_OAUTH.authUrl);
    expect(u.searchParams.get("scope")).toBe("pages_read_engagement,pages_show_list,pages_manage_posts");
    expect(u.searchParams.get("state")).toBe("s");
    expect(u.searchParams.has("code_challenge")).toBe(false);
  });

  it("exchanges the code and picks the configured Page's own token", async () => {
    const { fn, calls } = fakeFetch((c) =>
      c.url === FACEBOOK_OAUTH.tokenUrl
        ? json({ access_token: "USER" })
        : json({
            data: [
              { id: "1", access_token: "OTHER" },
              { id: "PAGE", access_token: "PT" },
            ],
          }),
    );
    const { userToken } = await exchangeFacebookCode(fn, {
      appId: "APP",
      appSecret: "SEC",
      code: "C",
      redirectUri: "http://127.0.0.1:9/oauth/callback",
    });
    expect(userToken).toBe("USER");
    expect((calls[0]!.init.body as URLSearchParams).get("code")).toBe("C");
    expect(await fetchPageToken(fn, { userToken, pageId: "PAGE" })).toEqual({ pageToken: "PT" });
    expect((calls[1]!.init.headers as Record<string, string>).Authorization).toBe("Bearer USER");
  });

  it("fails clearly when the Page is not listed, and keeps tokens out of error messages", async () => {
    const none = fakeFetch(() => json({ data: [{ id: "1", access_token: "OTHER" }] }));
    await expect(fetchPageToken(none.fn, { userToken: "U", pageId: "PAGE" })).rejects.toThrow(/that Page/);
    const bad = fakeFetch(() => new Response('{"access_token":"LEAKME"}', { status: 400 }));
    const err = await exchangeFacebookCode(bad.fn, { appId: "a", code: "c", redirectUri: "r" }).catch(
      (e) => e,
    );
    expect(err).toBeInstanceOf(ApiError);
    expect(err.message).not.toMatch(/LEAKME/);
  });

  it("refuses to send a user token to an address outside the Meta hosts", async () => {
    const { fn, calls } = fakeFetch(() => json({}));
    await expect(
      fetchPageToken(fn, { userToken: "U", pageId: "P", pagesUrl: "https://evil.example/me/accounts" }),
    ).rejects.toThrow(/untrusted/);
    expect(calls).toHaveLength(0);
  });
});

describe("Facebook QA gates", () => {
  it("each phase failure is mocked: start, upload and finish refusals all stop at their phase", async () => {
    const start = happy({ start: new Response("no", { status: 500 }) });
    await expect(uploadFacebookReel({ fetch: start.fn, tokens }, input())).rejects.toThrow(/busy/);
    expect(start.calls).toHaveLength(1);
    const up = happy({ up: new Response("no", { status: 400 }) });
    await expect(uploadFacebookReel({ fetch: up.fn, tokens }, input())).rejects.toBeInstanceOf(
      NeedsUserError,
    );
    expect(up.calls.map((c) => c.url)).toEqual([START, UPLOAD]);
    const fin = happy({ fin: new Response("no", { status: 400 }) });
    await expect(uploadFacebookReel({ fetch: fin.fn, tokens }, input())).rejects.toBeInstanceOf(
      NeedsUserError,
    );
    expect(fin.calls).toHaveLength(3);
  });

  it("uses the owner's wording when the Page login expired", async () => {
    const { fn } = happy({ start: new Response("no", { status: 401 }) });
    await expect(uploadFacebookReel({ fetch: fn, tokens }, input())).rejects.toThrow(
      "Facebook needs you. Reconnect your account before this post can be sent.",
    );
  });

  it("a hostile token address is rejected before any credential is sent", async () => {
    const { fn, calls } = fakeFetch(() => json({}));
    for (const tokenUrl of [
      "https://evil.example/t",
      "http://graph.facebook.com/t",
      "https://graph.facebook.com.evil.example/t",
    ])
      await expect(
        exchangeFacebookCode(fn, { appId: "a", appSecret: "SEC", code: "c", redirectUri: "r", tokenUrl }),
      ).rejects.toThrow(/untrusted/);
    expect(calls).toHaveLength(0);
  });

  it("log redaction removes Page tokens in headers, query strings and JSON", () => {
    const text =
      'Authorization: OAuth EAAB123 Bearer EAAB456 ?access_token=EAAB789 {"access_token":"EAAB000"}';
    expect(redact(text)).not.toMatch(/EAAB/);
  });
});

describe("redaction of Meta token shapes (format assumptions unverified)", () => {
  it("removes EA-style tokens and bare long token-like strings from free text", () => {
    const page = "EAAGm0PX4ZCpsBO" + "ZBabcdefghij1234567890";
    const bare = "a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4";
    const out = redact(`Graph said token ${page} and ${bare} were bad; OAuth ${bare.slice(0, 20)}`);
    expect(out).not.toContain(page);
    expect(out).not.toContain(bare.slice(0, 20));
    expect(out).toContain("were bad");
  });

  it("an ApiError built from a Meta error body carries no token", () => {
    const body = '{"error":{"message":"Invalid OAuth access token EAAGm0PX4ZCpsBOZBabcdefghij1234567890"}}';
    expect(new ApiError(400, body).message).not.toMatch(/EAAGm0PX/);
  });

  it("keeps ordinary text, short ids, long words without digits and file names readable", () => {
    const text =
      "Facebook answered HTTP 400 for page 1234567890123 in C:\\Videos\\clip-final.mp4 internationalization-and-localization-requirements";
    expect(redact(text)).toBe(text);
  });
});
