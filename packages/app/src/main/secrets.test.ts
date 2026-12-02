import { mkdtemp, readdir, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { describe, expect, it } from "vitest";
import { SecretStore, guardCipher, type Cipher } from "./secrets";
import { parseEnv, parseSecretValues, secretCopyArg, secretNameArg } from "../shared/secrets";

// Reversible stand-in for DPAPI; the real one needs Electron.
const fake = (available = true, stale = false): Cipher => ({
  available: async () => available,
  encrypt: async (s) => Buffer.from(`enc:${s}`.split("").reverse().join("")),
  decrypt: async (b) => {
    const text = b.toString().split("").reverse().join("");
    if (!text.startsWith("enc:")) throw new Error("cannot decrypt");
    return { value: text.slice(4), stale };
  },
});

async function store(available = true) {
  const dir = await mkdtemp(join(tmpdir(), "sh-"));
  const file = join(dir, "secrets.json");
  return { file, s: new SecretStore(file, fake(available)) };
}

describe("SecretStore", () => {
  it("saves encrypted values and reports only which are set", async () => {
    const { file, s } = await store();
    await s.setMany({ KICK_CLIENT_ID: "abc123", X_STREAM_KEY: " key-1 " });
    expect(await s.status()).toMatchObject({
      KICK_CLIENT_ID: true,
      X_STREAM_KEY: true,
      GOOGLE_CLIENT_ID: false,
    });
    expect(await s.get("X_STREAM_KEY")).toBe("key-1");
    expect(await readFile(file, "utf8")).not.toContain("abc123");
  });

  it("refuses unknown names, empty values and oversize values", async () => {
    const { s } = await store();
    await expect(s.setMany({ PATH: "x" })).rejects.toThrow("Unknown setting");
    await expect(s.setMany({ KICK_CLIENT_ID: "  " })).rejects.toThrow("Invalid value");
    await expect(s.setMany({ KICK_CLIENT_ID: "x".repeat(5000) })).rejects.toThrow("Invalid value");
  });

  it("refuses to store when secure storage is unavailable", async () => {
    const { s } = await store(false);
    await expect(s.setMany({ KICK_CLIENT_ID: "abc" })).rejects.toThrow("not available");
    expect((await s.status()).KICK_CLIENT_ID).toBe(false);
  });

  it("clears a value and keeps concurrent saves", async () => {
    const { s } = await store();
    await Promise.all([s.setMany({ KICK_CLIENT_ID: "a" }), s.setMany({ TWITCH_CLIENT_ID: "b" })]);
    expect(await s.status()).toMatchObject({ KICK_CLIENT_ID: true, TWITCH_CLIENT_ID: true });
    await s.clear("KICK_CLIENT_ID");
    expect(await s.get("KICK_CLIENT_ID")).toBeNull();
    expect(await s.get("TWITCH_CLIENT_ID")).toBe("b");
  });
});

describe("parseEnv", () => {
  it("keeps only allowlisted, non-empty values and strips quotes and comments", () => {
    const out = parseEnv(
      [
        "# note",
        'KICK_CLIENT_ID="abc"',
        "TWITCH_CLIENT_ID=",
        "PATH=/bin",
        "X_STREAM_KEY = k=1 ",
        "bad line",
      ].join("\r\n"),
    );
    expect(out).toEqual({ KICK_CLIENT_ID: "abc", X_STREAM_KEY: "k=1" });
  });

  it("recovery: moves a corrupt file aside instead of wiping it on the next save", async () => {
    const { file, s } = await store();
    await writeFile(file, "{not json");
    expect(await s.status()).toMatchObject({ KICK_CLIENT_ID: false });
    await s.setMany({ KICK_CLIENT_ID: "abc" });
    const dir = dirname(file);
    const kept = (await readdir(dir)).filter((f) => f.includes(".corrupt-"));
    expect(kept).toHaveLength(1);
    expect(await readFile(join(dir, kept[0]), "utf8")).toBe("{not json");
    expect(await s.get("KICK_CLIENT_ID")).toBe("abc");
  });

  it("recovery: reports a value that cannot be decrypted as not saved", async () => {
    const { file, s } = await store();
    await writeFile(file, JSON.stringify({ KICK_CLIENT_ID: Buffer.from("garbage").toString("base64") }));
    expect((await s.status()).KICK_CLIENT_ID).toBe(false);
    expect(await s.get("KICK_CLIENT_ID")).toBeNull();
  });

  it("recovery: re-encrypts a value when the OS says the key changed", async () => {
    const dir = await mkdtemp(join(tmpdir(), "sh-"));
    const file = join(dir, "secrets.json");
    await new SecretStore(file, fake()).setMany({ KICK_CLIENT_ID: "abc" });
    const cipher = fake(true, true);
    let encrypts = 0;
    const encrypt = cipher.encrypt;
    cipher.encrypt = async (v) => (encrypts++, encrypt(v));
    expect(await new SecretStore(file, cipher).get("KICK_CLIENT_ID")).toBe("abc");
    expect(encrypts).toBe(1);
  });
});

describe("SecretStore.lookup", () => {
  it("tells absent, value and unavailable apart", async () => {
    const dir = await mkdtemp(join(tmpdir(), "sh-"));
    const file = join(dir, "secrets.json");
    const up = { on: true };
    const cipher: Cipher = {
      ...fake(),
      available: async () => up.on,
      decrypt: async (b) => {
        if (!up.on) throw new Error("locked");
        return fake().decrypt(b);
      },
    };
    const s = new SecretStore(file, cipher);
    expect(await s.lookup("KICK_CLIENT_ID")).toEqual({ state: "absent" });
    await s.setMany({ KICK_CLIENT_ID: "abc" });
    expect(await s.lookup("KICK_CLIENT_ID")).toEqual({ state: "value", value: "abc" });
    up.on = false;
    expect(await s.lookup("KICK_CLIENT_ID")).toEqual({ state: "unavailable" });
    expect(await s.get("KICK_CLIENT_ID")).toBeNull();
    // A temporary outage must not be mistaken for "not saved" and must not erase the value.
    up.on = true;
    expect(await s.get("KICK_CLIENT_ID")).toBe("abc");
  });

  it("treats a non-string entry in the file as absent", async () => {
    const dir = await mkdtemp(join(tmpdir(), "sh-"));
    const file = join(dir, "secrets.json");
    await writeFile(file, JSON.stringify({ KICK_CLIENT_ID: { evil: true } }));
    expect(await new SecretStore(file, fake()).lookup("KICK_CLIENT_ID")).toEqual({ state: "absent" });
  });
});

describe("guardCipher", () => {
  it("blocks every cipher call in self-check mode", async () => {
    const g = guardCipher(fake(), () => true);
    expect(await g.available()).toBe(false);
    await expect(g.encrypt("x")).rejects.toThrow();
    await expect(g.decrypt(Buffer.from("x"))).rejects.toThrow();
    expect(await guardCipher(fake(), () => false).available()).toBe(true);
  });
});

describe("IPC secret arguments", () => {
  it("only plain objects of allowlisted names with string values pass", () => {
    expect(parseSecretValues({ KICK_CLIENT_ID: "a" })).toEqual({ KICK_CLIENT_ID: "a" });
    for (const bad of [
      null,
      [],
      "x",
      { KICK_CLIENT_ID: 5 },
      { KICK_CLIENT_ID: {} },
      { YOUTUBE_REFRESH_TOKEN: "t" },
      { PATH: "x" },
    ])
      expect(() => parseSecretValues(bad)).toThrow();
  });
  it("secrets:clear arguments must be allowlisted string names", () => {
    expect(secretNameArg("X_STREAM_KEY")).toBe("X_STREAM_KEY");
    for (const bad of ["YOUTUBE_REFRESH_TOKEN", 5, null, ["X_STREAM_KEY"], undefined])
      expect(() => secretNameArg(bad)).toThrow();
  });
  it("secrets:copy refuses write-only names, so META_APP_SECRET cannot be copied to the clipboard", () => {
    expect(secretCopyArg("X_STREAM_KEY")).toBe("X_STREAM_KEY");
    expect(() => secretCopyArg("META_APP_SECRET")).toThrow();
    expect(() => secretCopyArg("YOUTUBE_REFRESH_TOKEN")).toThrow();
  });
});
