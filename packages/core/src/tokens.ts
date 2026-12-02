import { readFile, writeFile } from "node:fs/promises";
import { ApiError, type Fetch, type TokenProvider } from "./http";

export interface TokenStore {
  getRefreshToken(): Promise<string | undefined>;
  setRefreshToken(token: string): Promise<void>;
}

export interface RefreshOptions {
  fetch: Fetch;
  tokenUrl: string;
  clientId: string;
  clientSecret?: string;
  store: TokenStore;
}

// Standard OAuth refresh-token grant. Kick and X rotate refresh tokens, so any new one is written back.
export function refreshingTokens(opts: RefreshOptions): TokenProvider {
  let cached: { token: string; expiresAt: number } | undefined;
  return {
    async get(forceRefresh = false) {
      if (!forceRefresh && cached && cached.expiresAt > Date.now() + 30_000) return cached.token;
      const refreshToken = await opts.store.getRefreshToken();
      if (!refreshToken) throw new Error("Not connected: no refresh token");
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
      });
      if (!res.ok) throw new ApiError(res.status, await res.text());
      const data = (await res.json()) as {
        access_token: string;
        refresh_token?: string;
        expires_in?: number;
      };
      if (data.refresh_token && data.refresh_token !== refreshToken) {
        await opts.store.setRefreshToken(data.refresh_token);
      }
      cached = { token: data.access_token, expiresAt: Date.now() + (data.expires_in ?? 3600) * 1000 };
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
