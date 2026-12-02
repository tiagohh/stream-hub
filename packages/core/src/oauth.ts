import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { ApiError, type Fetch } from "./http";

// Google endpoints and parameters. The scope NAME "youtube.upload" is confirmed by the discovery document
// (docs/research/uploads-youtube-facebook-instagram.md). Everything else here is UNVERIFIED (Google's OAuth
// pages could not be read): both URLs, the full scope URL prefix, access_type=offline, prompt=consent,
// the 127.0.0.1 loopback redirect for Desktop clients, and that the token response echoes `scope`.
export const GOOGLE_OAUTH = {
  authUrl: "https://accounts.google.com/o/oauth2/v2/auth",
  tokenUrl: "https://oauth2.googleapis.com/token",
  scope: "https://www.googleapis.com/auth/youtube.upload",
  // Hosts a bearer token may be sent to (UNVERIFIED that the resumable session address stays on these).
  apiHosts: ["googleapis.com"] as readonly string[],
  authHosts: ["accounts.google.com"] as readonly string[],
} as const;

export interface Pkce {
  verifier: string;
  challenge: string;
  method: "S256";
}

// S256 only: "plain" is never offered. Both values are base64url (RFC 7636).
export function createPkce(random: (n: number) => Buffer = randomBytes): Pkce {
  const verifier = random(48).toString("base64url");
  const challenge = createHash("sha256").update(verifier).digest("base64url");
  return { verifier, challenge, method: "S256" };
}

export const createState = (random: (n: number) => Buffer = randomBytes) => random(32).toString("base64url");

// Constant-time comparison, so the state check leaks nothing through timing.
export function stateMatches(expected: string, actual: string | null | undefined): boolean {
  if (typeof actual !== "string") return false;
  const a = Buffer.from(expected);
  const b = Buffer.from(actual);
  return a.length === b.length && timingSafeEqual(a, b);
}

export function buildAuthUrl(o: {
  clientId: string;
  redirectUri: string;
  state: string;
  challenge: string;
  scope?: string;
}): string {
  const u = new URL(GOOGLE_OAUTH.authUrl);
  u.search = new URLSearchParams({
    client_id: o.clientId,
    redirect_uri: o.redirectUri,
    response_type: "code",
    scope: o.scope ?? GOOGLE_OAUTH.scope,
    state: o.state,
    code_challenge: o.challenge,
    code_challenge_method: "S256",
    access_type: "offline",
    prompt: "consent",
  }).toString();
  return u.toString();
}

export class OAuthError extends Error {}

// Exchanges the one-time code. Only the refresh token is returned for storage; the access token is discarded
// (the first upload fetches a fresh one), so it never has to be kept anywhere.
export async function exchangeCode(
  fetchFn: Fetch,
  o: {
    clientId: string;
    clientSecret?: string;
    code: string;
    verifier: string;
    redirectUri: string;
    requiredScope?: string;
    tokenUrl?: string;
  },
): Promise<{ refreshToken: string }> {
  const body = new URLSearchParams({
    grant_type: "authorization_code",
    code: o.code,
    code_verifier: o.verifier,
    client_id: o.clientId,
    redirect_uri: o.redirectUri,
  });
  if (o.clientSecret) body.set("client_secret", o.clientSecret);
  const res = await fetchFn(o.tokenUrl ?? GOOGLE_OAUTH.tokenUrl, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body,
    signal: AbortSignal.timeout(30_000),
  });
  if (!res.ok) throw new ApiError(res.status, await res.text());
  const data = (await res.json()) as { refresh_token?: unknown; scope?: unknown };
  if (typeof data.refresh_token !== "string" || !data.refresh_token)
    throw new OAuthError(
      "Google did not return a refresh token. Remove StreamHub's access in your Google account and connect again.",
    );
  const need = o.requiredScope ?? GOOGLE_OAUTH.scope;
  const granted = typeof data.scope === "string" ? data.scope.split(/\s+/) : [];
  if (!granted.includes(need)) throw new OAuthError("Google did not grant the YouTube upload permission.");
  return { refreshToken: data.refresh_token };
}
