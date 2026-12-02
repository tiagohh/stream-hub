import { describe, expect, it } from "vitest";
import { isTrustedUrl } from "./trust";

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
});
