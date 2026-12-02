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
    if (dev) {
      const d = new URL(dev);
      // The dev server must be on this PC: a remote origin set through the environment is never trusted.
      const local = ["localhost", "127.0.0.1", "[::1]"].includes(d.hostname);
      return d.protocol === "http:" && local && u.origin === d.origin;
    }
    if (u.protocol !== "file:") return false;
    u.hash = "";
    u.search = "";
    return u.href === ctx.indexFileUrl;
  } catch {
    return false;
  }
}
