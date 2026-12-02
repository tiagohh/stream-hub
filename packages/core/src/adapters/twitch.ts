import { authedFetch, readJson, type Fetch, type TokenProvider } from "../http";
import type { AdapterResult, PlatformAdapter, StreamPlan } from "../types";

const API = "https://api.twitch.tv/helix";
const JSON_HEADERS = { "Content-Type": "application/json" };

interface Segment {
  start_time: string;
  is_recurring: boolean;
}

export interface TwitchOptions {
  clientId: string;
  // Affiliate or Partner requirement for one-off segments is unverified; the user's channel is an Affiliate.
  oneOffSegments?: boolean;
}

export class TwitchAdapter implements PlatformAdapter {
  id = "twitch" as const;
  private broadcasterId?: string;

  constructor(
    private tokens: TokenProvider,
    private opts: TwitchOptions,
    private fetchFn: Fetch = fetch,
  ) {}

  private call(path: string, init: RequestInit = {}) {
    return authedFetch(this.fetchFn, this.tokens, `${API}${path}`, init, { "Client-Id": this.opts.clientId });
  }

  private async getBroadcasterId() {
    if (!this.broadcasterId) {
      const res = await readJson<{ data: { id: string }[] }>(await this.call("/users"));
      const id = res.data[0]?.id;
      if (!id) throw new Error("Twitch returned no user for this token");
      this.broadcasterId = id;
    }
    return this.broadcasterId;
  }

  private sameSlot(a: Date, b: Date, recurring: boolean) {
    const sameTime = a.getUTCHours() === b.getUTCHours() && a.getUTCMinutes() === b.getUTCMinutes();
    return recurring ? sameTime && a.getUTCDay() === b.getUTCDay() : a.getTime() === b.getTime();
  }

  async schedule(plan: StreamPlan): Promise<AdapterResult> {
    const id = await this.getBroadcasterId();
    const recurring = !this.opts.oneOffSegments;
    // An empty schedule makes Twitch answer 404, which just means nothing exists yet.
    const existing = await this.call(`/schedule?broadcaster_id=${id}`)
      .then((r) => readJson<{ data?: { segments?: Segment[] } }>(r))
      .catch(() => ({}) as { data?: { segments?: Segment[] } });
    const found = (existing.data?.segments ?? []).some(
      (s) => s.is_recurring === recurring && this.sameSlot(new Date(s.start_time), plan.startAt, recurring),
    );
    if (!found) {
      await this.call(`/schedule/segment?broadcaster_id=${id}`, {
        method: "POST",
        headers: JSON_HEADERS,
        body: JSON.stringify({
          start_time: plan.startAt.toISOString().replace(/\.\d{3}Z$/, "Z"),
          timezone: plan.timezone,
          duration: Math.min(1380, Math.max(30, plan.durationMin)),
          is_recurring: recurring,
          title: plan.title,
          ...(plan.categories.twitch ? { category_id: plan.categories.twitch } : {}),
        }),
      });
    }
    return {
      platform: "twitch",
      status: "scheduled",
      fields: { title: "ok", startTime: "ok", category: plan.categories.twitch ? "ok" : "unsupported" },
      message: found ? "Segment already existed" : recurring ? "Weekly recurring segment" : undefined,
    };
  }

  async apply(plan: StreamPlan): Promise<AdapterResult> {
    const id = await this.getBroadcasterId();
    await this.call(`/channels?broadcaster_id=${id}`, {
      method: "PATCH",
      headers: JSON_HEADERS,
      body: JSON.stringify({
        title: plan.title,
        ...(plan.categories.twitch ? { game_id: plan.categories.twitch } : {}),
        ...(plan.tags.length
          ? { tags: plan.tags.map((t) => t.replace(/\s+/g, "").slice(0, 25)).slice(0, 10) }
          : {}),
      }),
    });
    const key = await this.call(`/streams/key?broadcaster_id=${id}`)
      .then((r) => readJson<{ data?: { stream_key: string }[] }>(r))
      .catch(() => undefined);
    return {
      platform: "twitch",
      status: "applied",
      fields: {
        title: "ok",
        category: plan.categories.twitch ? "ok" : "unsupported",
        tags: plan.tags.length ? "ok" : "unsupported",
        description: "unsupported",
        thumbnail: "unsupported",
      },
      streamKey: key?.data?.[0]?.stream_key,
    };
  }
}
