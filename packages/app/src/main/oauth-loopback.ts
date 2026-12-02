import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { stateMatches } from "@streamhub/core/oauth";

export const CALLBACK_PATH = "/oauth/callback";
// 2 to 5 minutes is the allowed range: long enough to sign in with a password manager and two-factor.
export const LOOPBACK_TIMEOUT_MS = 4 * 60_000;

const PAGE =
  "<!doctype html><meta charset=utf-8><title>StreamHub</title><p>You can close this tab and return to StreamHub.</p>";
const HEADERS = {
  "Content-Type": "text/html; charset=utf-8",
  "Cache-Control": "no-store",
  "Referrer-Policy": "no-referrer",
  "Content-Security-Policy": "default-src 'none'",
  "X-Content-Type-Options": "nosniff",
};

export interface Loopback {
  redirectUri: string;
  // Resolves with the one-time code. Rejects on denial, timeout or close().
  code: Promise<string>;
  close(): void;
}

export interface LoopbackOptions {
  state: string;
  // Name shown in error messages; defaults to Google.
  provider?: string;
  timeoutMs?: number;
  // Injectable clock for tests.
  setTimer?: (fn: () => void, ms: number) => () => void;
}

const defaultTimer = (fn: () => void, ms: number) => {
  const t = setTimeout(fn, ms);
  return () => clearTimeout(t);
};

// One-shot listener on 127.0.0.1 with an OS-chosen port. Only GET on the exact path with the exact Host header
// is considered; the page is static (nothing from the request is reflected); it closes after the first answer
// that carries the right state. Windows firewall and browser behaviour with 127.0.0.1 are UNVERIFIED.
export async function startLoopback(o: LoopbackOptions): Promise<Loopback> {
  let settle!: { ok: (c: string) => void; fail: (e: Error) => void };
  const code = new Promise<string>((ok, fail) => (settle = { ok, fail }));
  code.catch(() => undefined);
  let done = false;
  let cancelTimer: () => void = () => {};
  const name = o.provider ?? "Google";

  const server: Server = createServer((req, res) => {
    const port = (server.address() as AddressInfo).port;
    const send = (status: number, body = "") => {
      res.writeHead(status, HEADERS);
      res.end(body);
    };
    if (req.method !== "GET" || req.headers.host !== `127.0.0.1:${port}`) return send(404);
    let url: URL;
    try {
      url = new URL(req.url ?? "", `http://127.0.0.1:${port}`);
    } catch {
      return send(400);
    }
    if (url.pathname !== CALLBACK_PATH) return send(404);
    // A wrong or missing state is ignored (the flow keeps waiting) so a stray request cannot cancel sign-in.
    if (!stateMatches(o.state, url.searchParams.get("state"))) return send(400, PAGE);
    const error = url.searchParams.get("error");
    const c = url.searchParams.get("code");
    send(200, PAGE);
    if (error) finish(() => settle.fail(new Error(`${name} sign-in was cancelled or refused.`)));
    else if (c) finish(() => settle.ok(c));
    else finish(() => settle.fail(new Error(`${name} sign-in returned no code.`)));
  });

  function finish(fn: () => void) {
    if (done) return;
    done = true;
    cancelTimer();
    fn();
    // closeAllConnections so a kept-alive browser connection cannot hold the port open.
    server.close();
    server.closeAllConnections();
  }

  await new Promise<void>((ok, fail) => {
    server.once("error", fail);
    server.listen(0, "127.0.0.1", () => ok());
  });
  const port = (server.address() as AddressInfo).port;
  cancelTimer = (o.setTimer ?? defaultTimer)(
    () => finish(() => settle.fail(new Error("Sign-in took too long and was cancelled."))),
    o.timeoutMs ?? LOOPBACK_TIMEOUT_MS,
  );
  return {
    redirectUri: `http://127.0.0.1:${port}${CALLBACK_PATH}`,
    code,
    close: () => finish(() => settle.fail(new Error("Sign-in was cancelled."))),
  };
}
