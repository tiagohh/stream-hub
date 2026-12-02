export type Fetch = typeof fetch;

export interface TokenProvider {
  get(forceRefresh?: boolean): Promise<string>;
}

export class ApiError extends Error {
  constructor(
    public status: number,
    public body: string,
  ) {
    super(`HTTP ${status}: ${body.slice(0, 200)}`);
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
): Promise<Response> {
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
