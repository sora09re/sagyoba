import { once } from "node:events";
import { existsSync } from "node:fs";
import type { Server } from "node:http";
import path from "node:path";
import { createInterface } from "node:readline/promises";
import { fileURLToPath } from "node:url";
import { showInvisible } from "#shared/show-invisible.ts";
import { toSyncKeyHash } from "#shared/values.ts";
import { createAppServer } from "../adapters/app-server.ts";
import { openBrowser } from "../adapters/open-browser.ts";
import { takeSyncKey } from "../adapters/sync-key.ts";
import { say, systemLanguage } from "../adapters/system-language.ts";
import { prepareFolder } from "./default-folder.ts";
import { addTutorials, askToConnect, isConnected } from "./first-run.ts";
import { runNewVersion } from "./restart.ts";
import { startFileSync } from "./start-file-sync.ts";
import { toGuidePath } from "./workspace.ts";

const host = "127.0.0.1";

export const defaultPort = 4747;

const portAttempts = 20;

interface ServeOptions {
  readonly cliPath: string;
  readonly open: boolean;
  readonly port?: string | undefined;
}

/** ビルドしたアプリの場所。配布するコマンド（dist-cli）と、server/src から直に動かすときとで、深さが違う。 */
const findAppDirectory = (): string => {
  const directory = ["../dist", "../../../dist"]
    .map((place) => fileURLToPath(new URL(place, import.meta.url)))
    .find((place) => existsSync(path.join(place, "index.html")));
  if (directory === undefined) {
    throw new Error(say({ en: "The app is not built yet.", ja: "アプリがビルドされていません。" }));
  }
  return directory;
};

const offerToConnect = async (directory: string): Promise<void> => {
  const terminal = createInterface({ input: process.stdin, output: process.stdout });
  try {
    const written = await askToConnect(
      process.cwd(),
      directory,
      async (question) => await terminal.question(question),
    );
    if (written.length > 0) {
      process.stdout.write(
        say({
          en: `Added to ${written.join(" and ")}.\n\n`,
          ja: `${written.join(" と ")} に書きました。\n\n`,
        }),
      );
    }
  } finally {
    terminal.close();
  }
};

const toPort = (text: string): number => {
  const port = Number(text);
  if (!/^\d+$/u.test(text) || port > 65_535) {
    throw new Error(
      say({
        en: "Give --port a number from 0 to 65535.",
        ja: "--port には 0 から 65535 の番号を指定してください。",
      }),
    );
  }
  return port;
};

const tryListen = async (server: Server, port: number): Promise<boolean> => {
  try {
    server.listen(port, host);
    await once(server, "listening");
    return true;
  } catch (error) {
    if (error instanceof Error && "code" in error && error.code === "EADDRINUSE") {
      return false;
    }
    throw error;
  }
};

const listen = async (server: Server, portText: string | undefined): Promise<number> => {
  const firstPort = portText === undefined ? defaultPort : toPort(portText);
  // ポートを指定されたら、ほかの番号には変えない。
  const lastPort = portText === undefined ? firstPort + portAttempts - 1 : firstPort;
  for (let port = firstPort; port <= lastPort; port += 1) {
    // 空いている番号が見つかるまで、順に試す。
    // oxlint-disable-next-line no-await-in-loop
    if (await tryListen(server, port)) {
      const address = server.address();
      return typeof address === "object" && address !== null ? address.port : port;
    }
  }
  throw new Error(
    say({
      en: `Port ${firstPort} is in use. Choose another number with --port.`,
      ja: `ポート ${firstPort} は使用中です。--port で別の番号を指定してください。`,
    }),
  );
};

/** 人が端末で起動したときの案内。 */
const toPersonGuide = async (guide: string): Promise<string> => {
  const connectHint = (await isConnected(process.cwd()))
    ? ""
    : say({
        en: 'To skip pasting next time and just tell your AI "check my Sagyoba comments": npx sagyoba connect\n',
        ja: "次から、貼らずに「Sagyoba のコメントを見て」と言うだけで済ませるには: npx sagyoba connect\n",
      });
  return say({
    en: `To talk with your AI, paste this sentence into Claude Code, Codex, or another AI agent that can read files and run commands:

  Read ${guide} and reply to my comments. After you reply, wait for my next comment.

The AI then replies to your comments in the browser and waits for the next one.
${connectHint}Press Ctrl+C to stop.
`,
    ja: `AI と話すには、Claude Code や Codex など、ファイルを読んでコマンドを動かせる AI に、次の1文を貼ってください:

  ${guide} を読んで、コメントに返事をしてください。返事をしたら、次のコメントを待ってください。

貼ると、AI がブラウザのコメントに返事をして、次のコメントを待ちます。
${connectHint}止めるには Ctrl+C を押します。
`,
  });
};

/** 端末でなければ、AI が起動している。1文を貼ってもらわなくても、自分で続けられるようにする。 */
const toAiNextStep = (guide: string): string =>
  `If you are an AI agent: keep this command running in the background. Now read ${guide}, reply to the open comments, and wait for the next one as it describes.
`;

/** 開けなくても、表示した URL を自分で開けるので止めない。 */
const reportOpenFailure = (): void => {
  process.stdout.write(
    say({
      en: "Could not open your browser. Open the URL above.\n",
      ja: "ブラウザを開けませんでした。上の URL を開いてください。\n",
    }),
  );
};

/** フォルダを同期するサーバーを起動し、AI に貼る1文を出す。 */
export const serve = async (
  directory: string,
  { cliPath, open, port }: ServeOptions,
): Promise<void> => {
  const key = takeSyncKey(process.env);
  const server = createAppServer(findAppDirectory());
  await prepareFolder(directory);
  await addTutorials(directory, systemLanguage);
  const isPerson = process.stdin.isTTY && process.stdout.isTTY;
  if (isPerson) {
    await offerToConnect(directory);
  }
  // 起動し直すのは、始まってからなので、そのときには入っている。
  const running: { port: number; stopFileSync?: () => void } = { port: defaultPort };
  const stop = () => {
    running.stopFileSync?.();
    server.close();
    server.closeAllConnections();
  };
  running.stopFileSync = await startFileSync({
    cliPath,
    directory,
    httpServer: server,
    key,
    onError: (message) => {
      console.error(showInvisible(message));
    },
    restart: async (version) => {
      process.off("SIGINT", stop);
      process.off("SIGTERM", stop);
      stop();
      await once(server, "close");
      runNewVersion(version, { directory, key, port: running.port });
    },
  });
  running.port = await listen(server, port);
  const url = `http://${host}:${running.port}/${toSyncKeyHash(key)}`;
  const guide = toGuidePath(directory);

  process.stdout.write(`Sagyoba: ${url}
${say({ en: "Folder", ja: "ファイルのフォルダ" })}: ${directory}

${isPerson ? await toPersonGuide(guide) : toAiNextStep(guide)}`);
  if (open) {
    await openBrowser(url, reportOpenFailure);
  }

  process.once("SIGINT", stop);
  process.once("SIGTERM", stop);
};
