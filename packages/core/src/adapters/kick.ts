import { authedFetch, type Fetch, type TokenProvider } from "../http";
import type { AdapterResult, PlatformAdapter, StreamPlan } from "../types";

const API = "https://api.kick.com/public/v1";

export class KickAdapter implements PlatformAdapter {
  id = "kick" as const;
  constructor(
    private tokens: TokenProvider,
    private fetchFn: Fetch = fetch,
    // Kick's stream key endpoint isn't verified here, so the key is entered by the user.
    private streamKey?: string,
  ) {}

  // Kick has no scheduling API; metadata is applied at start time.
  async schedule(): Promise<AdapterResult> {
    return {
      platform: "kick",
      status: "deferred",
      fields: {
        title: "deferred",
        category: "deferred",
        description: "unsupported",
        thumbnail: "unsupported",
      },
      streamKey: this.streamKey,
      message: "Applied shortly before start (app must be running)",
    };
  }

  async apply(plan: StreamPlan): Promise<AdapterResult> {
    const category = plan.categories.kick ? Number(plan.categories.kick) : undefined;
    await authedFetch(this.fetchFn, this.tokens, `${API}/channels`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        stream_title: plan.title,
        ...(category ? { category_id: category } : {}),
        ...(plan.tags.length ? { custom_tags: plan.tags } : {}),
      }),
    });
    return {
      platform: "kick",
      status: "applied",
      fields: {
        title: "ok",
        category: category ? "ok" : "unsupported",
        tags: plan.tags.length ? "ok" : "unsupported",
        description: "unsupported",
        thumbnail: "unsupported",
      },
      streamKey: this.streamKey,
    };
  }
}
