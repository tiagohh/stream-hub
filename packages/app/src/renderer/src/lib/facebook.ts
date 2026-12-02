import { useEffect, useState } from "react";
import { redact } from "@streamhub/core/http";
import { cleanError } from "./youtube";

export type FacebookView =
  "loading" | "connected" | "not_connected" | "unavailable" | "no_app" | "no_page" | "check_failed";

export const FACEBOOK_LABEL: Record<FacebookView, string> = {
  loading: "Checking…",
  connected: "Connected",
  not_connected: "Not connected",
  unavailable: "Secret store unavailable",
  no_app: "App ID missing",
  no_page: "Page not chosen",
  check_failed: "Could not check",
};

// The Page is chosen by saving its ID: a Page picker would need Meta's page-list answer, which is unverified.
export const FACEBOOK_HINT = {
  no_app: "Save your Meta app ID on the Accounts page, then connect Facebook.",
  no_page: "Choose a Facebook Page before connecting.",
} as const;

const VAGUE = /^(failed|error|unknown error|undefined|\[object object\])?\.?$/i;

export const facebookError = (e: unknown) => {
  const text = cleanError(e).trim();
  return VAGUE.test(text) || text.length < 4
    ? "Facebook did not finish connecting. Check your internet connection, your Meta App ID and your Page ID, then try again."
    : text;
};

// The bridge returns status only, never a token. Errors are shown as the main process words them.
export function useFacebook(reloadKey = 0) {
  const bridge = window.streamhub;
  const [view, setView] = useState<FacebookView>(window.streamhub ? "loading" : "not_connected");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (!bridge) return;
    let live = true;
    Promise.all([bridge.facebookStatus(), bridge.secretsStatus()])
      .then(([s, secrets]) => {
        if (!live) return;
        setBusy(s.connecting);
        setView(
          s.state === "unavailable"
            ? "unavailable"
            : s.state === "connected"
              ? "connected"
              : !secrets.META_APP_ID
                ? "no_app"
                : !secrets.META_PAGE_ID
                  ? "no_page"
                  : "not_connected",
        );
      })
      .catch((e) => {
        if (!live) return;
        setError(redact(cleanError(e)));
        setView("check_failed");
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
      setError(redact(facebookError(e)));
    }
    setBusy(false);
    setTick((t) => t + 1);
  };

  return {
    view,
    busy,
    error,
    connect: () => act(() => bridge!.facebookConnect()),
    disconnect: () => act(() => bridge!.facebookDisconnect()),
    retry: () => {
      setError("");
      setView("loading");
      setTick((t) => t + 1);
    },
  };
}
