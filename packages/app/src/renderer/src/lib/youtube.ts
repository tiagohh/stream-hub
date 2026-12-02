import { useEffect, useState } from "react";

export type YouTubeView = "loading" | "connected" | "not_connected" | "unavailable" | "no_client";

export const YOUTUBE_LABEL: Record<YouTubeView, string> = {
  loading: "Checking…",
  connected: "Connected",
  not_connected: "Not connected",
  unavailable: "Secret store unavailable",
  no_client: "Client ID missing",
};

export const cleanError = (e: unknown) =>
  e instanceof Error ? e.message.replace(/^Error invoking remote method '[^']+': (Error: )?/, "") : "Failed";

const VAGUE = /^(failed|error|unknown error|undefined|\[object object\])?\.?$/i;

// A bare "Failed" or empty message tells the owner nothing, so add what to try next.
export const youtubeError = (e: unknown) => {
  const text = cleanError(e).trim();
  return VAGUE.test(text) || text.length < 4
    ? "YouTube did not finish connecting. Check your internet connection and your Google client ID, then try again."
    : text;
};

// The bridge returns status only, never a token. Errors are shown as the main process words them.
export function useYouTube(reloadKey = 0) {
  const bridge = window.streamhub;
  const [view, setView] = useState<YouTubeView>(window.streamhub ? "loading" : "not_connected");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (!bridge) return;
    let live = true;
    Promise.all([bridge.youtubeStatus(), bridge.secretsStatus()])
      .then(([s, secrets]) => {
        if (!live) return;
        setBusy(s.connecting);
        setView(
          s.state === "unavailable"
            ? "unavailable"
            : s.state === "connected"
              ? "connected"
              : secrets.GOOGLE_CLIENT_ID
                ? "not_connected"
                : "no_client",
        );
      })
      .catch((e) => {
        if (!live) return;
        setError(cleanError(e));
        setView("unavailable");
      });
    return () => {
      live = false;
    };
  }, [bridge, tick, reloadKey]);

  const act = async (fn: () => Promise<unknown>) => {
    setError("");
    setBusy(true);
    try {
      await fn();
    } catch (e) {
      setError(youtubeError(e));
    }
    setBusy(false);
    setTick((t) => t + 1);
  };

  return {
    view,
    busy,
    error,
    connect: () => act(() => bridge!.youtubeConnect()),
    disconnect: () => act(() => bridge!.youtubeDisconnect()),
  };
}
