import { readFile, rename, writeFile } from "node:fs/promises";
import { MAX_SECRET_LENGTH, SECRET_NAMES, type SecretStatus } from "../shared/secrets";

export interface Cipher {
  available(): Promise<boolean>;
  encrypt(plain: string): Promise<Buffer>;
  decrypt(data: Buffer): Promise<string>;
}

// Encrypted key/value file. Values leave this class only through get(), which only the main process calls.
export class SecretStore {
  private queue: Promise<unknown> = Promise.resolve();

  constructor(
    private file: string,
    private cipher: Cipher,
  ) {}

  private async read(): Promise<Record<string, string>> {
    try {
      const data = JSON.parse(await readFile(this.file, "utf8"));
      return typeof data === "object" && data !== null ? data : {};
    } catch {
      return {};
    }
  }

  private async write(data: Record<string, string>) {
    const tmp = `${this.file}.tmp`;
    await writeFile(tmp, JSON.stringify(data, null, 2));
    await rename(tmp, this.file);
  }

  // Serialises read-modify-write so two quick saves cannot overwrite each other.
  private exclusive<T>(fn: () => Promise<T>): Promise<T> {
    const run = this.queue.then(fn, fn);
    this.queue = run.catch(() => undefined);
    return run;
  }

  private check(name: string) {
    if (!SECRET_NAMES.includes(name)) throw new Error(`Unknown setting: ${name}`);
  }

  async status(): Promise<SecretStatus> {
    const data = await this.read();
    return Object.fromEntries(SECRET_NAMES.map((n) => [n, typeof data[n] === "string"]));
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
    const stored = (await this.read())[name];
    if (typeof stored !== "string") return null;
    try {
      return await this.cipher.decrypt(Buffer.from(stored, "base64"));
    } catch {
      return null;
    }
  }
}
