import { randomUUID } from "node:crypto";
import { readFile, rename, writeFile } from "node:fs/promises";

// One validated JSON file: serialized atomic saves, and an unreadable or invalid file is moved aside
// (never overwritten) so the app starts from defaults without destroying the owner's data.
export class JsonStore {
  private queue: Promise<unknown> = Promise.resolve();

  constructor(
    private file: string,
    private problem: (value: unknown) => string | null,
    private maxBytes = 1_000_000,
  ) {}

  async load(): Promise<unknown | null> {
    let text: string;
    try {
      text = await readFile(this.file, "utf8");
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code === "ENOENT") return null;
      throw err;
    }
    try {
      const value = JSON.parse(text);
      if (!this.problem(value)) return value;
    } catch {
      // unreadable: fall through to quarantine
    }
    await rename(this.file, `${this.file}.corrupt-${Date.now()}`).catch(() => undefined);
    return null;
  }

  save(value: unknown): Promise<void> {
    const problem = this.problem(value);
    if (problem) return Promise.reject(new Error(problem));
    const json = JSON.stringify(value, null, 2);
    if (Buffer.byteLength(json) > this.maxBytes) return Promise.reject(new Error("File too large"));
    const run = this.queue.then(async () => {
      const tmp = `${this.file}.${randomUUID()}.tmp`;
      await writeFile(tmp, json);
      await rename(tmp, this.file);
    });
    this.queue = run.catch(() => undefined);
    return run;
  }
}
