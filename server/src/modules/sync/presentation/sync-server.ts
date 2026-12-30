import type { EventEmitter } from "node:events";
import type { IncomingMessage } from "node:http";
import type { Duplex } from "node:stream";
import { WebSocketServer } from "ws";
import type { RawData, WebSocket } from "ws";
import { fileSyncPath, parseFileSyncClientMessage } from "#shared/sync-protocol.ts";
import type { FileSyncClientMessage, FileSyncServerMessage } from "#shared/sync-protocol.ts";
import { isLocalHost } from "../../../shared/local-host.ts";
import { runInBackground } from "../../../shared/run-in-background.ts";

const maxMessageBytes = 16 * 1024 * 1024;

interface SyncServerOptions {
  /** つないだブラウザに、はじめに知らせること。 */
  readonly greeting?: FileSyncServerMessage | undefined;
  /** 副プロトコルの名前で、合言葉が渡されたか。Host と Origin は、ブラウザ以外のプログラムなら自由に書ける。 */
  readonly hasKey: (subprotocol: string | undefined) => boolean;
  readonly httpServer: Pick<EventEmitter, "off" | "on">;
  readonly onError: (error: unknown) => void;
  /** 届いた知らせのとおりに動き、返事があれば返す。 */
  readonly run: (message: FileSyncClientMessage) => Promise<FileSyncServerMessage | undefined>;
}

interface SyncServer {
  /** つながっているブラウザのすべてに知らせる。 */
  readonly broadcast: (message: FileSyncServerMessage) => void;
  readonly stop: () => void;
}

/** ほかのサイトのページから、手元のファイルを読み書きできないようにする。 */
const isSameOriginRequest = ({ headers }: IncomingMessage): boolean =>
  isLocalHost(headers.host) && headers.origin === `http://${headers.host}`;

const readMessage = (data: RawData): FileSyncClientMessage => {
  // 届くのは文字だけなので、分割されていない Buffer になる。
  const message = Buffer.isBuffer(data)
    ? parseFileSyncClientMessage(data.toString("utf-8"))
    : undefined;
  if (message === undefined) {
    throw new Error("Received a message that Sagyoba cannot read.");
  }
  return message;
};

const send = (client: WebSocket, message: FileSyncServerMessage): void => {
  if (client.readyState === client.OPEN) {
    client.send(JSON.stringify(message));
  }
};

/** ブラウザとの WebSocket の受付。 */
export const createSyncServer = ({
  greeting,
  hasKey,
  httpServer,
  onError,
  run,
}: SyncServerOptions): SyncServer => {
  const webSocketServer = new WebSocketServer({ maxPayload: maxMessageBytes, noServer: true });
  const handleUpgrade = (request: IncomingMessage, socket: Duplex, head: Buffer) => {
    // ほかの通信（Vite の更新の知らせなど）には触らない。
    if (request.url !== fileSyncPath) {
      return;
    }
    if (!isSameOriginRequest(request) || !hasKey(request.headers["sec-websocket-protocol"])) {
      // 断る前に相手が切ると、受け取り手のない失敗になり、サーバーごと止まる。
      socket.on("error", () => {
        socket.destroy();
      });
      // 相手が閉じるのを待たない。残ると、サーバーが止まらない。
      socket.end("HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n", () => {
        socket.destroy();
      });
      return;
    }
    webSocketServer.handleUpgrade(request, socket, head, (client) => {
      webSocketServer.emit("connection", client, request);
    });
  };
  const handleMessage = async (client: WebSocket, data: RawData) => {
    const reply = await run(readMessage(data));
    if (reply !== undefined) {
      send(client, reply);
    }
  };
  webSocketServer.on("connection", (client) => {
    client.on("error", onError);
    if (greeting !== undefined) {
      send(client, greeting);
    }
    client.on("message", (data) => {
      runInBackground(async () => {
        await handleMessage(client, data);
      }, onError);
    });
  });
  httpServer.on("upgrade", handleUpgrade);

  return {
    broadcast: (message) => {
      for (const client of webSocketServer.clients) {
        send(client, message);
      }
    },
    stop: () => {
      httpServer.off("upgrade", handleUpgrade);
      for (const client of webSocketServer.clients) {
        client.terminate();
      }
      webSocketServer.close();
    },
  };
};
