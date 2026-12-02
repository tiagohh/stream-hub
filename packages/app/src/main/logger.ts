import { appendFile, rename, stat } from "node:fs/promises";
import { redact } from "@streamhub/core/http";

export { redact };

const MAX_BYTES = 512_000;

// Small append-only log in userData. Everything is redacted before it is written.
export function createLogger(file: string, now: () => Date = () => new Date()) {
  let queue: Promise<unknown> = Promise.resolve();
  return (message: string, err?: unknown) => {
    const detail = err instanceof Error ? (err.stack ?? err.message) : err === undefined ? "" : String(err);
    const line = redact(`${now().toISOString()} ${message}${detail ? `\n${detail}` : ""}\n`);
    queue = queue
      .then(async () => {
        const size = await stat(file)
          .then((s) => s.size)
          .catch(() => 0);
        if (size > MAX_BYTES) await rename(file, `${file}.old`).catch(() => undefined);
        await appendFile(file, line);
      })
      .catch(() => undefined);
    return queue as Promise<void>;
  };
}
