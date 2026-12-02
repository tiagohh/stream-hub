import { readFile, writeFile } from "node:fs/promises";
import { ApiError, type Fetch, type TokenProvider } from "./http";

export interface TokenStore {
  getRefreshToken(): Promise<string | undefined>;
  setRefreshToken(token: string): Promise<void>;
  // Called when the provider says the refresh token is no longer valid (invalid_grant).
  clearRefreshToken?(): Promise<void>;
}

export class NotConnectedError extends Error {
  constructor() {
    super("Not connected: no refresh token");
  }
}

// The provider rejected the refresh token for good (revoked, expired, changed password). Never retried.
export class InvalidGrantError extends Error {
  constructor() {
    super("The login was rejected by the provider. Connect again.");
  }
}

export interface RefreshOptions {
  fetch: Fetch;
  tokenUrl: string;
  clientId: string;
  clientSecret?: string;
  store: TokenStore;
  now?: () => number;
}

// Standard OAuth refresh-token grant. Kick and X rotate refresh tokens, so any new one is written back.
// The access token lives only in this closure (memory); only the refresh token is ever stored.
export function refreshingTokens(opts: RefreshOptions): TokenProvider {
  const now = opts.now ?? Date.now;
  let cached: { token: string; expiresAt: number } | undefined;
  return {
    async get(forceRefresh = false) {
      if (!forceRefresh && cached && cached.expiresAt > now() + 30_000) return cached.token;
      const refreshToken = await opts.store.getRefreshToken();
      if (!refreshToken) throw new NotConnectedError();
      const body = new URLSearchParams({
        grant_type: "refresh_token",
        refresh_token: refreshToken,
        client_id: opts.clientId,
      });
      if (opts.clientSecret) body.set("client_secret", opts.clientSecret);
      const res = await opts.fetch(opts.tokenUrl, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body,
        signal: AbortSignal.timeout(30_000),
      });
      if (!res.ok) {
        const text = await res.text();
        if (res.status === 400 && /"error"\s*:\s*"invalid_grant"/.test(text)) {
          cached = undefined;
          await opts.store.clearRefreshToken?.();
          throw new InvalidGrantError();
        }
        throw new ApiError(res.status, text);
      }
      const data = (await res.json()) as {
        access_token?: unknown;
        refresh_token?: unknown;
        expires_in?: unknown;
      };
      if (typeof data.access_token !== "string" || !data.access_token)
        throw new Error("The provider answered without an access token");
      if (
        typeof data.refresh_token === "string" &&
        data.refresh_token &&
        data.refresh_token !== refreshToken
      ) {
        await opts.store.setRefreshToken(data.refresh_token);
      }
      const ttl = typeof data.expires_in === "number" && data.expires_in > 0 ? data.expires_in : 3600;
      cached = { token: data.access_token, expiresAt: now() + ttl * 1000 };
      return cached.token;
    },
  };
}

// Keeps one refresh token in a .env file, rewriting only its own line.
export class EnvFileTokenStore implements TokenStore {
  constructor(
    private path: string,
    private key: string,
  ) {
    if (!/^[A-Z0-9_]+$/.test(key)) throw new Error(`Invalid env key: ${key}`);
  }

  private async read(): Promise<string> {
    return readFile(this.path, "utf8").catch(() => "");
  }

  async getRefreshToken() {
    const match = (await this.read()).match(new RegExp(`^${this.key}=(.*)$`, "m"));
    return match?.[1]?.trim() || undefined;
  }

  async setRefreshToken(token: string) {
    const text = await this.read();
    const line = `${this.key}=${token}`;
    const re = new RegExp(`^${this.key}=.*$`, "m");
    const next = re.test(text)
      ? text.replace(re, () => line)
      : `${text}${text && !text.endsWith("\n") ? "\n" : ""}${line}\n`;
    await writeFile(this.path, next);
  }
}
