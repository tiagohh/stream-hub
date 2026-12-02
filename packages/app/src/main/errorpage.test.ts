import { describe, expect, it } from "vitest";
import { errorPageUrl, isErrorPage } from "./errorpage";

describe("errorPageUrl", () => {
  it("builds a data page that escapes the description", () => {
    const url = errorPageUrl(`<script>alert("x")</script>`);
    expect(isErrorPage(url)).toBe(true);
    const html = decodeURIComponent(url.slice(url.indexOf(",") + 1));
    expect(html).not.toContain("<script>");
    expect(html).toContain("&lt;script&gt;");
    expect(html).toContain("could not load its window");
  });

  it("does not treat the app or web pages as the error page", () => {
    expect(isErrorPage("file:///app/index.html")).toBe(false);
    expect(isErrorPage("https://example.com")).toBe(false);
  });
});
