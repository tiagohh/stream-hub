import { isHttpsHost } from "@streamhub/core/http";

// Pages the app may send to the owner's browser. Anything else a page asks for is dropped, so a compromised
// or mistaken link can never open an arbitrary site (or a file:/custom-scheme URL) from StreamHub.
export const EXTERNAL_HOSTS: readonly string[] = ["kick.com"];

export const isAllowedExternal = (url: string) => isHttpsHost(url, EXTERNAL_HOSTS);
