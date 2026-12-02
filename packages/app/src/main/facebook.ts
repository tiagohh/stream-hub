import { buildCopy } from "@streamhub/core/uploads";
import { AmbiguousError, NeedsUserError, type Job, type Runner } from "@streamhub/core/scheduler";
import { isHttpsHost, type Fetch, type TokenProvider } from "@streamhub/core/http";
import { NotConnectedError } from "@streamhub/core/tokens";
import { OAuthError, createState } from "@streamhub/core/oauth";
import {
  FACEBOOK_OAUTH,
  buildFacebookAuthUrl,
  exchangeFacebookCode,
  fetchPageToken,
} from "@streamhub/core/facebook-oauth";
import { uploadFacebookReel } from "@streamhub/core/facebook-reels";
import { FACEBOOK_PAGE_ID, FACEBOOK_PAGE_TOKEN } from "../shared/secrets";
import type { PickedVideo, SavedPlan, VideoPaths } from "../shared/uploads";
import { SecretUnavailableError, type SecretStore } from "./secrets";
import { startLoopback, type Loopback } from "./oauth-loopback";
import { openPickedVideo } from "./videofile";

// The Page token and its Page ID are stored OS-encrypted in their own file. How Meta renews a Page token is
// unverified, so nothing is refreshed here: a rejected token means the owner connects again.
export function facebookTokenProvider(store: SecretStore): TokenProvider {
  return {
    async get() {
      const r = await store.lookup(FACEBOOK_PAGE_TOKEN);
      if (r.state === "unavailable") throw new SecretUnavailableError();
      if (r.state !== "value") throw new NotConnectedError();
      return r.value;
    },
  };
}

async function readPageId(tokens: SecretStore) {
  const r = await tokens.lookup(FACEBOOK_PAGE_ID);
  if (r.state === "unavailable") throw new SecretUnavailableError();
  return r.state === "value" ? r.value : undefined;
}

// "Absent" asks the owner to act; "unavailable" is temporary, so the scheduler may retry.
async function readApp(settings: SecretStore) {
  const [id, secret, page] = await Promise.all([
    settings.lookup("META_APP_ID"),
    settings.lookup("META_APP_SECRET"),
    settings.lookup("META_PAGE_ID"),
  ]);
  if ([id, secret, page].some((r) => r.state === "unavailable")) throw new SecretUnavailableError();
  if (id.state !== "value")
    throw new NeedsUserError("Add your Meta App ID under Accounts, then connect Facebook.");
  if (page.state !== "value")
    throw new NeedsUserError("Add your Facebook Page ID under Accounts, then connect Facebook.");
  return {
    appId: id.value,
    appSecret: secret.state === "value" ? secret.value : undefined,
    pageId: page.value,
  };
}

export interface FacebookDeps {
  settings: SecretStore;
  tokens: SecretStore;
  fetch: Fetch;
  now: () => number;
  loadPlans: () => Promise<SavedPlan[]>;
  loadPaths: () => Promise<VideoPaths>;
  openExternal?: (url: string) => Promise<void>;
  startLoopback?: typeof startLoopback;
}

// Sends one scheduled Reel. The scheduler saves "uploading" before calling and treats ambiguous outcomes as
// Needs you; this also remembers them in memory, so the same job can never upload twice in one run.
export function createFacebookRunner(deps: FacebookDeps): Runner {
  const done = new Map<string, string>();
  const unsure = new Set<string>();
  const upload = async (job: Job) => {
    const known = done.get(job.id);
    if (known) return { remoteId: known };
    if (unsure.has(job.id))
      throw new AmbiguousError("An earlier attempt may already have reached Facebook. Check your Page.");
    const plan = (await deps.loadPlans()).find((p) => p.id === job.planId);
    if (!plan || !plan.post.platforms.includes("facebook"))
      throw new NeedsUserError("The plan was changed or deleted, so nothing was sent.");
    if (Date.parse(plan.post.scheduledAt) !== Date.parse(job.dueAt))
      throw new NeedsUserError("The plan's time changed after this job was made. Save the plan again.");
    const pickId = plan.file?.pickId;
    const paths = await deps.loadPaths();
    const pick: PickedVideo | undefined =
      pickId && Object.hasOwn(paths.picks, pickId) ? paths.picks[pickId] : undefined;
    const tokens = facebookTokenProvider(deps.tokens);
    const pageId = await readPageId(deps.tokens);
    if (!pageId) throw new NeedsUserError("Facebook is not connected. Connect Facebook, then post again.");
    const file = await openPickedVideo(pick);
    try {
      const copy = buildCopy(plan.post, "facebook");
      const out = await uploadFacebookReel(
        { fetch: deps.fetch, tokens },
        {
          pageId,
          title: copy.title ?? "",
          description: copy.description ?? "",
          publishAt: job.dueAt,
          nowMs: deps.now(),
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
      Promise.reject(new NeedsUserError("Facebook Reels are scheduled, not sent immediately.")),
  };
}

export type FacebookStatus = { state: "connected" | "not_connected" | "unavailable"; connecting: boolean };

// Connect/disconnect for the IPC layer. The renderer supplies nothing: the URL, scope and redirect are built
// here. The assumptions about Meta's sign-in are listed (all unverified) in core/facebook-oauth.ts.
export class FacebookAuth {
  private pending: Loopback | null = null;
  private busy = false;
  constructor(private deps: FacebookDeps) {}

  async status(): Promise<FacebookStatus> {
    const r = await this.deps.tokens.lookup(FACEBOOK_PAGE_TOKEN);
    const state = r.state === "value" ? "connected" : r.state === "absent" ? "not_connected" : "unavailable";
    return { state, connecting: this.busy };
  }

  // Only one sign-in at a time; the flag is set before the first await so two quick clicks cannot both start.
  async connect(): Promise<FacebookStatus> {
    if (this.busy)
      throw new Error("A Facebook sign-in is already open. Finish it or wait for it to time out.");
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
    const { appId, appSecret, pageId } = await readApp(this.deps.settings);
    const state = createState();
    const loop = await (this.deps.startLoopback ?? startLoopback)({ state, provider: "Facebook" });
    this.pending = loop;
    const url = buildFacebookAuthUrl({ appId, redirectUri: loop.redirectUri, state });
    if (!isHttpsHost(url, FACEBOOK_OAUTH.authHosts))
      throw new OAuthError("Refusing to open an untrusted sign-in address.");
    await (this.deps.openExternal ?? (() => Promise.reject(new Error("Cannot open a browser"))))(url);
    const code = await loop.code;
    const { userToken } = await exchangeFacebookCode(this.deps.fetch, {
      appId,
      appSecret,
      code,
      redirectUri: loop.redirectUri,
    });
    const { pageToken } = await fetchPageToken(this.deps.fetch, { userToken, pageId });
    await this.deps.tokens.setMany({ [FACEBOOK_PAGE_TOKEN]: pageToken, [FACEBOOK_PAGE_ID]: pageId });
  }

  // Local only: this removes StreamHub's copy. Revoking at Meta is not done (endpoint unverified).
  async disconnect(): Promise<FacebookStatus> {
    this.pending?.close();
    await this.deps.tokens.clear(FACEBOOK_PAGE_TOKEN);
    await this.deps.tokens.clear(FACEBOOK_PAGE_ID);
    return this.status();
  }
}
