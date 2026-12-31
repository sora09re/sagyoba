import { once } from "node:events";
import { mkdir, mkdtemp, writeFile } from "node:fs/promises";
import { request } from "node:http";
import type { IncomingHttpHeaders, IncomingMessage, Server } from "node:http";
import os from "node:os";
import path from "node:path";
import { text as readAll } from "node:stream/consumers";
import { afterEach, beforeEach, describe, expect, it } from "vite-plus/test";
import { WebSocket } from "ws";
import { forEachInOrder } from "#shared/in-order.ts";
import { fileSyncMetaTag, fileSyncPath } from "#shared/sync-protocol.ts";
import { toSyncSubprotocol } from "#shared/values.ts";
import { createSyncKey } from "../../src/adapters/sync-key.ts";
import { startFileSync } from "../../src/bootstrap/start-file-sync.ts";
import { createAppServer } from "../../src/adapters/app-server.ts";

interface TestResponse {
  readonly body: string;
  readonly headers: IncomingHttpHeaders;
  readonly status: number | undefined;
}

let server: Server;

let stopFileSync: () => void;

let port = 0;

const key = createSyncKey();

const get = async (url: string, headers = {}, method = "GET"): Promise<TestResponse> => {
  // fetch は URL の .. を先に片付けるので、そのまま送れる request を使う。
  const sent = request({ headers, host: "127.0.0.1", method, path: url, port });
  sent.end();
  // 届いた応答の型を保つ。
  // oxlint-disable-next-line promise/avoid-new
  const response = await new Promise<IncomingMessage>((resolve, reject) => {
    sent.on("response", resolve).on("error", reject);
  });
  return {
    body: await readAll(response),
    headers: response.headers,
    status: response.statusCode,
  };
};

const connect = async (
  headers: Readonly<Record<string, string>>,
  url = fileSyncPath,
  protocols: readonly string[] = [toSyncSubprotocol(key)],
): Promise<boolean> => {
  const socket = new WebSocket(`ws://127.0.0.1:${port}${url}`, [...protocols], { headers });
  try {
    await once(socket, "open");
    socket.close();
    return true;
  } catch {
    return false;
  }
};

describe("app server", () => {
  beforeEach(async () => {
    const root = await mkdtemp(path.join(os.tmpdir(), "app-server-"));
    const appDirectory = path.join(root, "app");
    await mkdir(appDirectory);
    await writeFile(path.join(appDirectory, "index.html"), "<head></head>app");
    await writeFile(path.join(root, "secret.txt"), "secret");
    server = createAppServer(appDirectory);
    stopFileSync = await startFileSync({
      cliPath: "cli.js",
      directory: path.join(root, "diagrams"),
      httpServer: server,
      key,
      onError: () => {},
    });
    server.listen(0, "127.0.0.1");
    await once(server, "listening");
    const address = server.address();
    port = typeof address === "object" && address !== null ? address.port : 0;
  });

  afterEach(() => {
    stopFileSync();
    server.close();
    server.closeAllConnections();
  });

  it("serves the app with the sync mark and a policy that blocks outside requests", async () => {
    const page = await get("/");
    expect(page.status).toBe(200);
    expect(page.body).toBe(`<head>${fileSyncMetaTag}</head>app`);
    expect(page.headers["content-security-policy"]).toContain("default-src 'self'");
    expect(page.headers["content-security-policy"]).toContain("frame-src 'self' blob:;");
  });

  it("does not serve files outside the app or requests for another host name", async () => {
    await forEachInOrder(
      ["/../secret.txt", "/%2e%2e/secret.txt", "/..%2fsecret.txt", "/%", "/none"],
      async (url) => {
        await expect(get(url)).resolves.toMatchObject({ body: "", status: 404 });
      },
    );
    await expect(get("/", { Host: `evil.example:${port}` })).resolves.toMatchObject({
      status: 403,
    });
    await expect(get("/", {}, "POST")).resolves.toMatchObject({ status: 405 });
  });

  it("accepts a sync connection from its own page, only at the sync address", async () => {
    const origin = `http://127.0.0.1:${port}`;
    await expect(connect({ Origin: origin })).resolves.toBeTruthy();
    await expect(connect({ Origin: origin }, "/other")).resolves.toBeFalsy();
  });

  it("refuses a sync connection that does not know the key, and never shows the key", async () => {
    const headers = { Origin: `http://127.0.0.1:${port}` };
    await expect(connect(headers, fileSyncPath, [])).resolves.toBeFalsy();
    const otherKey = toSyncSubprotocol(createSyncKey());
    await expect(connect(headers, fileSyncPath, [otherKey])).resolves.toBeFalsy();
    const page = await get("/");
    expect(page.body).not.toContain(key);
  });

  it("refuses sync connections from other pages", async () => {
    await expect(connect({})).resolves.toBeFalsy();
    await expect(connect({ Origin: "https://evil.example" })).resolves.toBeFalsy();
    await expect(connect({ Origin: "http://127.0.0.1:1" })).resolves.toBeFalsy();
    const rebound = `evil.example:${port}`;
    await expect(connect({ Host: rebound, Origin: `http://${rebound}` })).resolves.toBeFalsy();
  });
});
