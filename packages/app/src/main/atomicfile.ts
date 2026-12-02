import { randomUUID } from "node:crypto";
import { open, rename, unlink } from "node:fs/promises";

export interface AtomicOps {
  writeSynced(file: string, data: string): Promise<void>;
  rename(from: string, to: string): Promise<void>;
  unlink(file: string): Promise<void>;
  sleep(ms: number): Promise<void>;
}

const realOps: AtomicOps = {
  async writeSynced(file, data) {
    const handle = await open(file, "w");
    try {
      await handle.writeFile(data);
      await handle.sync();
    } finally {
      await handle.close();
    }
  },
  rename,
  unlink,
  sleep: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
};

// On Windows an antivirus scan or indexer can hold the target for a moment.
const RETRYABLE = new Set(["EPERM", "EBUSY", "EACCES"]);
const TRIES = 8;
const backoff = (attempt: number) => Math.min(20 * 2 ** attempt, 200);

// Writes a temp file, flushes it to disk, then renames it over the target. The temp file is removed on failure.
export async function writeFileAtomic(file: string, data: string, ops: AtomicOps = realOps) {
  const tmp = `${file}.${randomUUID()}.tmp`;
  try {
    await ops.writeSynced(tmp, data);
    for (let attempt = 1; ; attempt++) {
      try {
        await ops.rename(tmp, file);
        return;
      } catch (err) {
        if (attempt >= TRIES || !RETRYABLE.has((err as NodeJS.ErrnoException).code ?? "")) throw err;
        await ops.sleep(backoff(attempt - 1));
      }
    }
  } catch (err) {
    await ops.unlink(tmp).catch(() => undefined);
    throw err;
  }
}
