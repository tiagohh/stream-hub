// @vitest-environment node
import { request } from "node:http";
import { describe, expect, it } from "vitest";
import { CALLBACK_PATH, startLoopback } from "./oauth-loopback";

function get(port: number, path: string, o: { method?: string; host?: string } = {}) {
  return new Promise<{ status: number; headers: Record<string, unknown>; body: string }>((ok, fail) => {
    const req = request(
      {
        host: "127.0.0.1",
        port,
        path,
        method: o.method ?? "GET",
        headers: { host: o.host ?? `127.0.0.1:${port}` },
      },
      (res) => {
        let body = "";
        res.on("data", (d) => (body += d));
        res.on("end", () => ok({ status: res.statusCode ?? 0, headers: res.headers, body }));
      },
    );
    req.on("error", fail);
    req.end();
  });
}
const portOf = (uri: string) => Number(new URL(uri).port);

describe("OAuth loopback", () => {
  it("binds 127.0.0.1 on an ephemeral port and hands over the code once the state matches", async () => {
    const l = await startLoopback({ state: "STATE" });
    const port = portOf(l.redirectUri);
    expect(l.redirectUri).toBe(`http://127.0.0.1:${port}${CALLBACK_PATH}`);
    expect(port).toBeGreaterThan(0);
    const r = await get(port, `${CALLBACK_PATH}?code=THECODE&state=STATE`);
    expect(r.status).toBe(200);
    expect(r.headers["cache-control"]).toBe("no-store");
    expect(r.body).not.toMatch(/THECODE|STATE/);
    await expect(l.code).resolves.toBe("THECODE");
    await expect(get(port, `${CALLBACK_PATH}?code=X&state=STATE`)).rejects.toThrow();
  });

  it("ignores wrong state, wrong path, wrong method and wrong Host, and keeps waiting", async () => {
    const l = await startLoopback({ state: "STATE" });
    const port = portOf(l.redirectUri);
    expect((await get(port, `${CALLBACK_PATH}?code=A&state=OTHER`)).status).toBe(400);
    expect((await get(port, `${CALLBACK_PATH}?code=A`)).status).toBe(400);
    expect((await get(port, `/other?code=A&state=STATE`)).status).toBe(404);
    expect((await get(port, `${CALLBACK_PATH}?code=A&state=STATE`, { method: "POST" })).status).toBe(404);
    expect((await get(port, `${CALLBACK_PATH}?code=A&state=STATE`, { host: "evil.example" })).status).toBe(
      404,
    );
    expect((await get(port, `${CALLBACK_PATH}?code=GOOD&state=STATE`)).status).toBe(200);
    await expect(l.code).resolves.toBe("GOOD");
  });

  it("rejects when the user denies access", async () => {
    const l = await startLoopback({ state: "S" });
    await get(portOf(l.redirectUri), `${CALLBACK_PATH}?error=access_denied&state=S`);
    await expect(l.code).rejects.toThrow(/cancelled/);
  });

  it("times out using the injected clock and closes the port", async () => {
    let fire: () => void = () => {};
    const l = await startLoopback({
      state: "S",
      timeoutMs: 240_000,
      setTimer: (fn) => ((fire = fn), () => {}),
    });
    const port = portOf(l.redirectUri);
    fire();
    await expect(l.code).rejects.toThrow(/too long/);
    await expect(get(port, `${CALLBACK_PATH}?code=A&state=S`)).rejects.toThrow();
  });
});
