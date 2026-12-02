import { ApiError, isHttpsHost, readJson, type Fetch } from "./http";
import { OAuthError } from "./oauth";

// EVERYTHING in this file about Meta is UNVERIFIED. The official Meta pages could not be read when this was
// written (docs/research/uploads-youtube-facebook-instagram.md). Only these facts come from the research:
// the three permission NAMES below (they are the ones the fbsamples/reels_publishing_apis sample lists) and the
// version label v14.0 (the sample's rupload path). What this module ASSUMES, and must be checked against
// https://developers.facebook.com/docs before a real account is connected:
//  1. the sign-in dialog and token endpoint addresses below, and the Graph version in them;
//  2. a normal authorization-code flow that redirects to http://127.0.0.1:<port>/oauth/callback. Meta may not
//     accept a loopback redirect for desktop apps; if not, connecting fails and this flow must change;
//  3. NO PKCE: Meta's support for code_challenge is unknown, so only the `state` check protects the redirect;
//  4. the code exchange answers { access_token } (a user token) and may need the app secret;
//  5. GET /me/accounts lists { data: [{ id, access_token }] } and its access_token is the Page token the
//     Reels calls need. How long that Page token lives and how it is renewed is UNKNOWN: there is no refresh
//     here, so when Facebook rejects it the owner connects again;
//  6. the owner's scopes: whether these three permissions are enough, and whether App Review / Advanced Access
//     is needed before anyone other than the app's own roles can use them, are UNVERIFIED. The grant is not
//     checked in the response because it is unknown whether the response echoes it.
export const FACEBOOK_GRAPH_VERSION = "v14.0";

export const FACEBOOK_OAUTH = {
  authUrl: `https://www.facebook.com/${FACEBOOK_GRAPH_VERSION}/dialog/oauth`,
  tokenUrl: `https://graph.facebook.com/${FACEBOOK_GRAPH_VERSION}/oauth/access_token`,
  pagesUrl: `https://graph.facebook.com/${FACEBOOK_GRAPH_VERSION}/me/accounts`,
  // Permission names from the research sample (names verified as listed there; sufficiency unverified).
  scope: "pages_read_engagement,pages_show_list,pages_manage_posts",
  // Hosts a user or Page token may be sent to (unverified that Meta keeps these two for the Reels flow).
  apiHosts: ["graph.facebook.com", "rupload.facebook.com"] as readonly string[],
  authHosts: ["www.facebook.com"] as readonly string[],
} as const;

export function buildFacebookAuthUrl(o: {
  appId: string;
  redirectUri: string;
  state: string;
  scope?: string;
}): string {
  const u = new URL(FACEBOOK_OAUTH.authUrl);
  u.search = new URLSearchParams({
    client_id: o.appId,
    redirect_uri: o.redirectUri,
    response_type: "code",
    scope: o.scope ?? FACEBOOK_OAUTH.scope,
    state: o.state,
  }).toString();
  return u.toString();
}

// Exchanges the one-time code for a user token. It is only used to read the Page token and is then dropped.
export async function exchangeFacebookCode(
  fetchFn: Fetch,
  o: { appId: string; appSecret?: string; code: string; redirectUri: string; tokenUrl?: string },
): Promise<{ userToken: string }> {
  const body = new URLSearchParams({
    client_id: o.appId,
    redirect_uri: o.redirectUri,
    code: o.code,
  });
  if (o.appSecret) body.set("client_secret", o.appSecret);
  const url = o.tokenUrl ?? FACEBOOK_OAUTH.tokenUrl;
  if (!isHttpsHost(url, FACEBOOK_OAUTH.apiHosts))
    throw new OAuthError("Refusing an untrusted Facebook address.");
  const res = await fetchFn(url, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body,
    signal: AbortSignal.timeout(30_000),
  });
  if (!res.ok) throw new ApiError(res.status, await res.text());
  const data = (await readJson<{ access_token?: unknown }>(res).catch(() => undefined)) ?? {};
  if (typeof data.access_token !== "string" || !data.access_token)
    throw new OAuthError("Facebook did not return a login. Check your App ID and try again.");
  return { userToken: data.access_token };
}

// Looks the owner's Page up in the Pages the login manages and returns that Page's own token.
export async function fetchPageToken(
  fetchFn: Fetch,
  o: { userToken: string; pageId: string; pagesUrl?: string },
): Promise<{ pageToken: string }> {
  const url = o.pagesUrl ?? FACEBOOK_OAUTH.pagesUrl;
  if (!isHttpsHost(url, FACEBOOK_OAUTH.apiHosts))
    throw new OAuthError("Refusing an untrusted Facebook address.");
  const res = await fetchFn(url, {
    headers: { Authorization: `Bearer ${o.userToken}` },
    signal: AbortSignal.timeout(30_000),
  });
  if (!res.ok) throw new ApiError(res.status, await res.text());
  const data = (await readJson<{ data?: unknown }>(res).catch(() => undefined)) ?? {};
  const pages = Array.isArray(data.data) ? (data.data as { id?: unknown; access_token?: unknown }[]) : [];
  const page = pages.find((p) => p && p.id === o.pageId);
  if (!page || typeof page.access_token !== "string" || !page.access_token)
    throw new OAuthError(
      "Facebook did not give StreamHub access to that Page. Check the Page ID, and that you manage the Page.",
    );
  return { pageToken: page.access_token };
}
