import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { APP_ID } from "./appid";

const root = join(__dirname, "..", "..");

describe("AppUserModelId", () => {
  it("equals appId in electron-builder.yml", async () => {
    const yml = await readFile(join(root, "electron-builder.yml"), "utf8");
    const appId = /^appId:\s*["']?([^\s"'#]+)["']?\s*(?:#.*)?$/m.exec(yml)?.[1];
    expect(appId).toBeDefined();
    expect(APP_ID).toBe(appId);
  });

  it("is what the main process passes to setAppUserModelId", async () => {
    const main = await readFile(join(__dirname, "index.ts"), "utf8");
    expect(main).toContain("app.setAppUserModelId(APP_ID)");
  });
});
