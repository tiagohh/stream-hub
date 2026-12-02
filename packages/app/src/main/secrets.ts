import { readFile, rename } from "node:fs/promises";
import { writeFileAtomic } from "./atomicfile";
import { MAX_SECRET_LENGTH, SECRET_NAMES, type SecretStatus } from "../shared/secrets";

export interface Cipher {
  available(): Promise<boolean>;
  encrypt(plain: string): Promise<Buffer>;
  decrypt(data: Buffer): Promise<{ value: string; stale: boolean }>;
}

// Encrypted key/value file. Values leave this class only through get(), which only the main process calls.
export class SecretStore {
  private queue: Promise<unknown> = Promise.resolve();

  constructor(
    private file: string,
    private cipher: Cipher,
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
    if (!SECRET_NAMES.includes(name)) throw new Error(`Unknown setting: ${name}`);
  }

  // "Saved" means saved and readable on this PC; a value that cannot be decrypted counts as not saved.
  async status(): Promise<SecretStatus> {
    const data = await this.readQueued();
    const entries = await Promise.all(
      SECRET_NAMES.map(
        async (n) => [n, typeof data[n] === "string" && (await this.get(n)) !== null] as const,
      ),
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

  async get(name: string): Promise<string | null> {
    this.check(name);
    const stored = (await this.readQueued())[name];
    if (typeof stored !== "string") return null;
    try {
      const { value, stale } = await this.cipher.decrypt(Buffer.from(stored, "base64"));
      if (stale) {
        // The OS key changed; store the value again under the new key.
        const fresh = (await this.cipher.encrypt(value)).toString("base64");
        await this.exclusive(async () => this.write({ ...(await this.read()), [name]: fresh }));
      }
      return value;
    } catch {
      return null;
    }
  }
}
