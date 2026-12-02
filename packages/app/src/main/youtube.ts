import { buildCopy } from "@streamhub/core/uploads";
import { AmbiguousError, NeedsUserError, type Job, type Runner } from "@streamhub/core/scheduler";
import { isHttpsHost, type Fetch } from "@streamhub/core/http";
import { refreshingTokens, type TokenStore } from "@streamhub/core/tokens";
import {
  GOOGLE_OAUTH,
  OAuthError,
  buildAuthUrl,
  createPkce,
  createState,
  exchangeCode,
} from "@streamhub/core/oauth";
import { uploadYouTubeVideo } from "@streamhub/core/youtube-upload";
import { YOUTUBE_REFRESH_TOKEN } from "../shared/secrets";
import type { PickedVideo, SavedPlan, VideoPaths } from "../shared/uploads";
import { SecretUnavailableError, type SecretStore } from "./secrets";
import { startLoopback, type Loopback } from "./oauth-loopback";
import { openPickedVideo } from "./videofile";

// Only the refresh token is stored (OS-encrypted, in its own file). Access tokens stay in memory.
export function youtubeTokenStore(store: SecretStore): TokenStore {
  return {
    async getRefreshToken() {
      const r = await store.lookup(YOUTUBE_REFRESH_TOKEN);
      if (r.state === "unavailable") throw new SecretUnavailableError();
      return r.state === "value" ? r.value : undefined;
    },
    setRefreshToken: (token) => store.setMany({ [YOUTUBE_REFRESH_TOKEN]: token }),
    clearRefreshToken: () => store.clear(YOUTUBE_REFRESH_TOKEN),
  };
}

// "Absent" asks the owner to act; "unavailable" is temporary, so the scheduler may retry.
async function readClient(settings: SecretStore) {
  const [id, secret] = await Promise.all([
    settings.lookup("GOOGLE_CLIENT_ID"),
    settings.lookup("GOOGLE_CLIENT_SECRET"),
  ]);
  if (id.state === "unavailable" || secret.state === "unavailable") throw new SecretUnavailableError();
  if (id.state !== "value")
    throw new NeedsUserError("Add your Google client ID (and secret) under Accounts, then connect YouTube.");
  return { clientId: id.value, clientSecret: secret.state === "value" ? secret.value : undefined };
}

export interface YouTubeDeps {
  settings: SecretStore;
  tokens: SecretStore;
  fetch: Fetch;
  now: () => number;
  loadPlans: () => Promise<SavedPlan[]>;
  loadPaths: () => Promise<VideoPaths>;
  openExternal?: (url: string) => Promise<void>;
  startLoopback?: typeof startLoopback;
}

// Sends one scheduled upload. The scheduler saves "uploading" before calling and treats ambiguous outcomes as
// Needs you; this also remembers them in memory, so the same job can never upload twice in one run.
export function createYouTubeRunner(deps: YouTubeDeps): Runner {
  const done = new Map<string, string>();
  const unsure = new Set<string>();
  const upload = async (job: Job) => {
    const known = done.get(job.id);
    if (known) return { remoteId: known };
    if (unsure.has(job.id))
      throw new AmbiguousError("An earlier attempt may already have reached YouTube. Check YouTube Studio.");
    const plan = (await deps.loadPlans()).find((p) => p.id === job.planId);
    if (!plan || !plan.post.platforms.includes("youtube"))
      throw new NeedsUserError("The plan was changed or deleted, so nothing was sent.");
    if (Date.parse(plan.post.scheduledAt) !== Date.parse(job.dueAt))
      throw new NeedsUserError("The plan's time changed after this job was made. Save the plan again.");
    const pickId = plan.file?.pickId;
    const paths = await deps.loadPaths();
    const pick: PickedVideo | undefined =
      pickId && Object.hasOwn(paths.picks, pickId) ? paths.picks[pickId] : undefined;
    const client = await readClient(deps.settings);
    const tokens = refreshingTokens({
      fetch: deps.fetch,
      tokenUrl: GOOGLE_OAUTH.tokenUrl,
      ...client,
      store: youtubeTokenStore(deps.tokens),
      now: deps.now,
    });
    const file = await openPickedVideo(pick);
    try {
      const copy = buildCopy(plan.post, "youtube");
      const out = await uploadYouTubeVideo(
        { fetch: deps.fetch, tokens },
        {
          title: copy.title ?? "",
          description: copy.description ?? "",
          tags: copy.tags ?? [],
          publishAt: job.dueAt,
          file,
        },
      );
      done.set(job.id, out.remoteId);
      return out;
    } catch (e) {
      if (e instanceof AmbiguousError) unsure.add(job.id);
      throw e;
    } finally {
      await file.close();
    }
  };
  return {
    uploadScheduled: upload,
    publishNow: () =>
      Promise.reject(new NeedsUserError("YouTube posts are scheduled, not sent immediately.")),
  };
}

export type YouTubeStatus = { state: "connected" | "not_connected" | "unavailable"; connecting: boolean };

// Connect/disconnect for the IPC layer. The renderer supplies nothing: the URL, scope and redirect are built here.
export class YouTubeAuth {
  private pending: Loopback | null = null;
  private busy = false;
  constructor(private deps: YouTubeDeps) {}

  async status(): Promise<YouTubeStatus> {
    const r = await this.deps.tokens.lookup(YOUTUBE_REFRESH_TOKEN);
    const state = r.state === "value" ? "connected" : r.state === "absent" ? "not_connected" : "unavailable";
    return { state, connecting: this.busy };
  }

  // Only one sign-in at a time; the flag is set before the first await so two quick clicks cannot both start.
  async connect(): Promise<YouTubeStatus> {
    if (this.busy)
      throw new Error("A YouTube sign-in is already open. Finish it or wait for it to time out.");
    this.busy = true;
    try {
      await this.flow();
    } finally {
      this.pending?.close();
      this.pending = null;
      this.busy = false;
    }
    return this.status();
  }

  private async flow() {
    const { clientId, clientSecret } = await readClient(this.deps.settings);
    const pkce = createPkce();
    const state = createState();
    const loop = await (this.deps.startLoopback ?? startLoopback)({ state });
    this.pending = loop;
    const url = buildAuthUrl({ clientId, redirectUri: loop.redirectUri, state, challenge: pkce.challenge });
    if (!isHttpsHost(url, GOOGLE_OAUTH.authHosts))
      throw new OAuthError("Refusing to open an untrusted sign-in address.");
    await (this.deps.openExternal ?? (() => Promise.reject(new Error("Cannot open a browser"))))(url);
    const code = await loop.code;
    const { refreshToken } = await exchangeCode(this.deps.fetch, {
      clientId,
      clientSecret,
      code,
      verifier: pkce.verifier,
      redirectUri: loop.redirectUri,
    });
    await this.deps.tokens.setMany({ [YOUTUBE_REFRESH_TOKEN]: refreshToken });
  }

  // Local only: this removes StreamHub's copy. Revoking at Google is not done (endpoint unverified).
  async disconnect(): Promise<YouTubeStatus> {
    this.pending?.close();
    await this.deps.tokens.clear(YOUTUBE_REFRESH_TOKEN);
    return this.status();
  }
}
