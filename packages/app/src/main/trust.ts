export interface TrustContext {
  packaged: boolean;
  // ELECTRON_RENDERER_URL; only honoured when not packaged.
  devUrl?: string;
  // file: URL of the built renderer index.html.
  indexFileUrl: string;
}

// Dev: the Vite origin. Packaged: exactly our index.html (any other file: URL or origin is not ours).
export function isTrustedUrl(url: string, ctx: TrustContext): boolean {
  try {
    const u = new URL(url);
    const dev = ctx.packaged ? undefined : ctx.devUrl;
    if (dev) return u.origin === new URL(dev).origin;
    if (u.protocol !== "file:") return false;
    u.hash = "";
    u.search = "";
    return u.href === ctx.indexFileUrl;
  } catch {
    return false;
  }
}
