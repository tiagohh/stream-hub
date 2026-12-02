import { authedFetch, readJson, type Fetch, type TokenProvider } from "../http";
import type { AdapterResult, FieldStatus, PlatformAdapter, StreamPlan } from "../types";

const API = "https://www.googleapis.com/youtube/v3";
const UPLOAD = "https://www.googleapis.com/upload/youtube/v3";
const JSON_HEADERS = { "Content-Type": "application/json" };

interface IngestStream {
  id: string;
  cdn: { ingestionInfo: { streamName: string; ingestionAddress: string } };
}

export class YouTubeAdapter implements PlatformAdapter {
  id = "youtube" as const;
  constructor(
    private tokens: TokenProvider,
    private fetchFn: Fetch = fetch,
  ) {}

  private call(path: string, init: RequestInit = {}) {
    return authedFetch(this.fetchFn, this.tokens, path.startsWith("http") ? path : `${API}${path}`, init);
  }

  // One reusable stream keeps the OBS key constant across all daily broadcasts.
  private async ensureStream(): Promise<IngestStream> {
    const list = await readJson<{ items?: IngestStream[] }>(
      await this.call("/liveStreams?part=id,cdn,contentDetails&mine=true&maxResults=50"),
    );
    if (list.items?.length) return list.items[0];
    return readJson<IngestStream>(
      await this.call("/liveStreams?part=snippet,cdn,contentDetails", {
        method: "POST",
        headers: JSON_HEADERS,
        body: JSON.stringify({
          snippet: { title: "StreamHub main encoder" },
          cdn: { ingestionType: "rtmp", resolution: "variable", frameRate: "variable" },
          contentDetails: { isReusable: true },
        }),
      }),
    );
  }

  async schedule(plan: StreamPlan): Promise<AdapterResult> {
    const stream = await this.ensureStream();
    const snippet: Record<string, unknown> = {
      title: plan.title,
      description: plan.description,
      scheduledStartTime: plan.startAt.toISOString(),
      scheduledEndTime: new Date(plan.startAt.getTime() + plan.durationMin * 60_000).toISOString(),
    };
    const categoryId = plan.categories.youtube;
    if (categoryId) snippet.categoryId = categoryId;

    const broadcast = await readJson<{ id: string }>(
      await this.call("/liveBroadcasts?part=snippet,status,contentDetails", {
        method: "POST",
        headers: JSON_HEADERS,
        body: JSON.stringify({
          snippet,
          status: { privacyStatus: plan.privacy ?? "public", selfDeclaredMadeForKids: false },
          contentDetails: { enableAutoStart: true, enableAutoStop: true },
        }),
      }),
    );
    await this.call(`/liveBroadcasts/bind?part=id&id=${broadcast.id}&streamId=${stream.id}`, {
      method: "POST",
    });

    const fields: Record<string, FieldStatus> = {
      title: "ok",
      description: "ok",
      startTime: "ok",
      category: categoryId ? "ok" : "unsupported",
      thumbnail: "unsupported",
    };
    let message: string | undefined;
    if (plan.thumbnail) {
      try {
        await this.call(`${UPLOAD}/thumbnails/set?videoId=${broadcast.id}`, {
          method: "POST",
          headers: { "Content-Type": plan.thumbnail.mimeType },
          body: plan.thumbnail.data as BodyInit,
        });
        fields.thumbnail = "ok";
      } catch (e) {
        fields.thumbnail = "error";
        message = `Thumbnail failed (channel may need verification): ${(e as Error).message}`;
      }
    }
    return {
      platform: "youtube",
      status: "scheduled",
      fields,
      ref: broadcast.id,
      streamKey: stream.cdn.ingestionInfo.streamName,
      message,
    };
  }

  // YouTube is fully native; nothing to apply at start time.
  async apply(): Promise<AdapterResult> {
    return { platform: "youtube", status: "applied", fields: {} };
  }
}
