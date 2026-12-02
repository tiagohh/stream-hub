export type Fetch = typeof fetch;

export interface TokenProvider {
  get(forceRefresh?: boolean): Promise<string>;
}

const SECRET_KEYS =
  "code|state|access_token|refresh_token|id_token|client_secret|code_verifier|upload_id|app_secret|fb_exchange_token|appsecret_proof";

// UNVERIFIED format assumptions (Meta docs unreadable): Meta user and Page tokens start with "EA" followed by a
// long run of letters and digits. The generic rule catches any other long unbroken run that mixes letters and
// digits (40+ characters), which is the shape of tokens, secrets and base64url states.
const META_TOKEN = /\bEA[A-Za-z0-9]{20,}\b/g;
const LONG_RUN = /[A-Za-z0-9_-]{40,}/g;

// Removes tokens, OAuth codes and bearer headers from text that may be logged or shown.
export function redact(text: string): string {
  return text
    .replace(/\b(Bearer|Basic)\s+[A-Za-z0-9\-._~+/=]+/gi, "$1 [redacted]")
    .replace(/\b(OAuth)\s+[A-Za-z0-9\-._~+/=]{16,}/g, "$1 [redacted]")
    .replace(/(Authorization["']?\s*[:=]\s*)["']?[^\s"',}]+(?:\s+[^\s"',}]+)?/gi, "$1[redacted]")
    .replace(
      new RegExp(`(["']?\\b(?:${SECRET_KEYS})["']?\\s*[:=]\\s*)(?:"[^"]*"|'[^']*'|[^\\s&"',}]+)`, "gi"),
      "$1[redacted]",
    )
    .replace(META_TOKEN, "[redacted]")
    .replace(LONG_RUN, (m) => (/[A-Za-z]/.test(m) && /[0-9]/.test(m) ? "[redacted]" : m));
}

export class ApiError extends Error {
  constructor(
    public status: number,
    public body: string,
  ) {
    // The body is redacted here so no log line or toast built from the message can carry a token.
    super(`HTTP ${status}: ${redact(body).slice(0, 200)}`);
  }
}

// A bearer token may only be sent to https on one of the given hosts (exact name or a subdomain of it).
export function isHttpsHost(url: string, hosts: readonly string[]): boolean {
  try {
    const u = new URL(url);
    if (u.protocol !== "https:" || u.username || u.password) return false;
    return hosts.some((h) => u.hostname === h || u.hostname.endsWith(`.${h}`));
  } catch {
    return false;
  }
}

export const DEFAULT_TIMEOUT_MS = 30_000;

// Sends an authenticated request; on 401 refreshes the token once and retries.
// Each attempt is aborted after timeoutMs so a stalled connection cannot hang the scheduler.
export async function authedFetch(
  fetchFn: Fetch,
  tokens: TokenProvider,
  url: string,
  init: RequestInit = {},
  extraHeaders: Record<string, string> = {},
  timeoutMs = DEFAULT_TIMEOUT_MS,
  // When set, the bearer token is only sent to https on these hosts; anything else fails before any request.
  allowedHosts?: readonly string[],
): Promise<Response> {
  if (allowedHosts && !isHttpsHost(url, allowedHosts))
    throw new Error("Refusing to send credentials to that address");
  for (let attempt = 0; attempt < 2; attempt++) {
    const token = await tokens.get(attempt === 1);
    const timeout = AbortSignal.timeout(timeoutMs);
    const res = await fetchFn(url, {
      ...init,
      signal: init.signal ? AbortSignal.any([init.signal, timeout]) : timeout,
      headers: {
        ...(init.headers as Record<string, string>),
        ...extraHeaders,
        Authorization: `Bearer ${token}`,
      },
    });
    if (res.status === 401 && attempt === 0) continue;
    if (!res.ok) throw new ApiError(res.status, await res.text());
    return res;
  }
  throw new Error("unreachable");
}

export async function readJson<T>(res: Response): Promise<T> {
  const text = await res.text();
  return (text ? JSON.parse(text) : undefined) as T;
}
