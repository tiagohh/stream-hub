import { readFile, rename } from "node:fs/promises";
import { writeFileAtomic } from "./atomicfile";
import { MAX_SECRET_LENGTH, SECRET_NAMES, type SecretStatus } from "../shared/secrets";

export interface Cipher {
  available(): Promise<boolean>;
  encrypt(plain: string): Promise<Buffer>;
  decrypt(data: Buffer): Promise<{ value: string; stale: boolean }>;
}

export type Lookup =
  | { state: "value"; value: string }
  | { state: "absent" }
  // The OS key store could not decrypt right now (locked, not ready). The value may still exist: never treat as absent.
  | { state: "unavailable" };

export class SecretUnavailableError extends Error {
  constructor() {
    super("The secret store is temporarily unavailable. StreamHub will try again.");
  }
}

// Encrypted key/value file. Values leave this class only through get()/lookup(), which only the main process calls.
// `names` is the allowlist, so two stores (settings and OAuth tokens) can never read each other's entries.
export class SecretStore {
  private queue: Promise<unknown> = Promise.resolve();

  constructor(
    private file: string,
    private cipher: Cipher,
    private names: readonly string[] = SECRET_NAMES,
  ) {}

  // A missing file is "no secrets yet". A file that exists but cannot be parsed is moved aside
  // (never overwritten), so a later save cannot silently destroy what is in it.
  private async read(): Promise<Record<string, string>> {
    let text: string;
    try {
      text = await readFile(this.file, "utf8");
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code === "ENOENT") return {};
      throw e;
    }
    try {
      const data = JSON.parse(text);
      if (typeof data === "object" && data !== null && !Array.isArray(data)) return data;
    } catch {
      // falls through to quarantine
    }
    await rename(this.file, `${this.file}.corrupt-${Date.now()}`).catch(() => undefined);
    return {};
  }

  private write(data: Record<string, string>) {
    return writeFileAtomic(this.file, JSON.stringify(data, null, 2));
  }

  // Serialises read-modify-write so two quick saves cannot overwrite each other.
  private exclusive<T>(fn: () => Promise<T>): Promise<T> {
    const run = this.queue.then(fn, fn);
    this.queue = run.catch(() => undefined);
    return run;
  }

  // Reads outside a locked section wait for pending writes, so they never see a half-finished save.
  private readQueued() {
    return this.exclusive(() => this.read());
  }

  private check(name: string) {
    if (!this.names.includes(name)) throw new Error(`Unknown setting: ${name}`);
  }

  // The file is JSON anyone could edit, so only strings count as stored values.
  async lookup(name: string): Promise<Lookup> {
    this.check(name);
    const stored = (await this.readQueued())[name];
    if (typeof stored !== "string") return { state: "absent" };
    try {
      if (!(await this.cipher.available())) return { state: "unavailable" };
      const { value, stale } = await this.cipher.decrypt(Buffer.from(stored, "base64"));
      if (typeof value !== "string") return { state: "unavailable" };
      if (stale) {
        // The OS key changed; store the value again under the new key.
        const fresh = (await this.cipher.encrypt(value)).toString("base64");
        await this.exclusive(async () => this.write({ ...(await this.read()), [name]: fresh }));
      }
      return { state: "value", value };
    } catch {
      return { state: "unavailable" };
    }
  }

  // "Saved" means saved and readable on this PC; a value that cannot be decrypted counts as not saved.
  async status(): Promise<SecretStatus> {
    const data = await this.readQueued();
    const entries = await Promise.all(
      this.names.map(async (n) => [n, typeof data[n] === "string" && (await this.get(n)) !== null] as const),
    );
    return Object.fromEntries(entries);
  }

  async setMany(values: Record<string, string>) {
    for (const [name, value] of Object.entries(values)) {
      this.check(name);
      if (typeof value !== "string" || !value.trim() || value.length > MAX_SECRET_LENGTH) {
        throw new Error(`Invalid value for ${name}`);
      }
    }
    // Refuse to store anything when the OS cannot protect it; plain text would defeat the point.
    if (!(await this.cipher.available())) throw new Error("Secure storage is not available on this PC");
    const encrypted: Record<string, string> = {};
    for (const [name, value] of Object.entries(values)) {
      encrypted[name] = (await this.cipher.encrypt(value.trim())).toString("base64");
    }
    await this.exclusive(async () => this.write({ ...(await this.read()), ...encrypted }));
  }

  async clear(name: string) {
    this.check(name);
    await this.exclusive(async () => {
      const data = await this.read();
      delete data[name];
      await this.write(data);
    });
  }

  // For callers that only show or copy a value. Callers that act on it must use lookup() to tell
  // "not saved" from "temporarily unavailable".
  async get(name: string): Promise<string | null> {
    const r = await this.lookup(name);
    return r.state === "value" ? r.value : null;
  }
}

// The post-install self-check must never decrypt anything: with blocked=true every cipher call fails.
export function guardCipher(cipher: Cipher, blocked: () => boolean): Cipher {
  const stop = () => {
    throw new Error("Secrets are not available in this mode");
  };
  return {
    available: async () => (blocked() ? false : cipher.available()),
    encrypt: async (p) => (blocked() ? stop() : cipher.encrypt(p)),
    decrypt: async (d) => (blocked() ? stop() : cipher.decrypt(d)),
  };
}
