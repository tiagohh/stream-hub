import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { isTrustedUrl } from "./trust";
import { isAllowedExternal } from "./external";

const indexFileUrl =
  "file:///C:/Users/me/AppData/Local/Programs/StreamHub/resources/app.asar/out/renderer/index.html";
const packaged = { packaged: true, indexFileUrl };
const dev = { packaged: false, devUrl: "http://localhost:5173", indexFileUrl };

describe("isTrustedUrl", () => {
  it("accepts exactly the packaged index.html, ignoring hash and query", () => {
    expect(isTrustedUrl(indexFileUrl, packaged)).toBe(true);
    expect(isTrustedUrl(`${indexFileUrl}#accounts`, packaged)).toBe(true);
    expect(isTrustedUrl(`${indexFileUrl}?x=1`, packaged)).toBe(true);
  });

  it("rejects a foreign file: URL when packaged", () => {
    expect(isTrustedUrl("file:///C:/Users/me/Downloads/evil.html", packaged)).toBe(false);
    expect(isTrustedUrl(indexFileUrl.replace("index.html", "other.html"), packaged)).toBe(false);
  });

  it("rejects web origins and garbage when packaged, even if a dev URL is set", () => {
    expect(isTrustedUrl("https://example.com/", { ...packaged, devUrl: "https://example.com" })).toBe(false);
    expect(isTrustedUrl("not a url", packaged)).toBe(false);
    expect(isTrustedUrl("", packaged)).toBe(false);
  });

  it("in dev accepts only the Vite origin", () => {
    expect(isTrustedUrl("http://localhost:5173/", dev)).toBe(true);
    expect(isTrustedUrl("http://localhost:5173/#x", dev)).toBe(true);
    expect(isTrustedUrl("http://localhost:6000/", dev)).toBe(false);
    expect(isTrustedUrl("https://evil.example/", dev)).toBe(false);
    expect(isTrustedUrl(indexFileUrl, dev)).toBe(false);
  });

  it("in dev never trusts a dev URL that is not http on this PC", () => {
    for (const devUrl of ["http://evil.example:5173", "https://localhost:5173", "file:///x"])
      expect(isTrustedUrl(devUrl + "/", { packaged: false, devUrl, indexFileUrl })).toBe(false);
    expect(isTrustedUrl("http://127.0.0.1:5173/", { ...dev, devUrl: "http://127.0.0.1:5173" })).toBe(true);
  });
});

describe("isAllowedExternal", () => {
  it("opens only https pages on the allowlist", () => {
    expect(isAllowedExternal("https://kick.com/settings/developer")).toBe(true);
    for (const u of [
      "http://kick.com/",
      "https://evil.example/",
      "file:///C:/Windows/System32/calc.exe",
      "ms-msdt:x",
      "https://kick.com.evil.example/",
    ])
      expect(isAllowedExternal(u)).toBe(false);
  });
});

describe("renderer CSP", () => {
  it("restricts scripts, connections, objects, frames and forms to this app", () => {
    const html = readFileSync(join(__dirname, "../renderer/index.html"), "utf8");
    const csp = /Content-Security-Policy"\s+content="([^"]+)"/.exec(html)?.[1] ?? "";
    for (const d of [
      "default-src 'self'",
      "script-src 'self'",
      "connect-src 'self'",
      "object-src 'none'",
      "frame-src 'none'",
      "form-action 'none'",
      "base-uri 'none'",
    ])
      expect(csp).toContain(d);
    expect(csp).not.toMatch(/unsafe-eval|script-src[^;]*unsafe-inline|\*/);
  });
});
