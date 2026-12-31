import { once } from "node:events";
import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import type { Server } from "node:http";
import path from "node:path";
import { createInterface } from "node:readline/promises";
import { fileURLToPath } from "node:url";
import { z } from "zod";
import { findInOrder } from "#shared/in-order.ts";
import { showInvisible } from "#shared/show-invisible.ts";
import { AppVersionSchema, parseJson, toSyncKeyHash } from "#shared/values.ts";
import type { AppVersion } from "#shared/values.ts";
import { createAppServer } from "../adapters/app-server.ts";
import { openBrowser } from "../adapters/open-browser.ts";
import { createSyncKey } from "../adapters/sync-key.ts";
import { say, systemLanguage } from "../adapters/system-language.ts";
import { prepareFolder } from "./default-folder.ts";
import { addTutorials, askToConnect, isConnected } from "./first-run.ts";
import { onParentGone, receiveHandoff, restartWith, tellReady } from "./restart.ts";
import type { Handoff, NextStart } from "./restart.ts";
import { startFileSync } from "./start-file-sync.ts";
import { runInBackground } from "../shared/run-in-background.ts";
import { FilePathSchema } from "../shared/values.ts";
import { toGuidePath } from "./workspace.ts";

const host = "127.0.0.1";

export const defaultPort = 4747;

const portAttempts = 20;

const PackageSchema = z.object({ version: AppVersionSchema }).readonly();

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
  const ports = Array.from({ length: lastPort - firstPort + 1 }, (_, index) => firstPort + index);
  // 空いている番号が見つかるまで、順に試す。
  const port = await findInOrder(ports, async (candidate) => await tryListen(server, candidate));
  if (port !== undefined) {
    const address = server.address();
    return typeof address === "object" && address !== null ? address.port : port;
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

/** 人が押した更新で、次に起動するもの。 */
type Restart = Omit<NextStart, "handoff"> & Pick<Handoff, "calls">;

const reportError = (message: string): void => {
  console.error(showInvisible(message));
};

/** 配布したコマンドの版。リポジトリから直に動かすときも、同じ package.json を読む。 */
const readVersion = async (appDirectory: string): Promise<AppVersion> => {
  const text = await readFile(path.join(appDirectory, "../package.json"), "utf-8");
  return PackageSchema.parse(parseJson(text)).version;
};

/** 起動したときに、端末に出す文。更新で起動し直したときは、案内を繰り返さない。 */
const toStartText = async (
  guide: string,
  isPerson: boolean,
  version: AppVersion,
  handoff: Handoff | undefined,
): Promise<string> => {
  if (handoff === undefined) {
    return isPerson ? await toPersonGuide(guide) : toAiNextStep(guide);
  }
  return handoff.failed === undefined
    ? say({ en: `Updated to ${version}.\n`, ja: `${version} に更新しました。\n` })
    : say({
        en: `${handoff.failed} did not start, so ${version} is running again.\n`,
        ja: `${handoff.failed} を起動できなかったので、${version} に戻しました。\n`,
      });
};

/** はじめて開くフォルダと、はじめての人のための用意。更新で起動し直したときは、もう済んでいる。 */
const welcome = async (directory: string, isPerson: boolean): Promise<void> => {
  await addTutorials(directory, systemLanguage);
  if (isPerson) {
    await offerToConnect(directory);
  }
};

const stopServer = async (server: Server): Promise<void> => {
  const closed = once(server, "close");
  server.close();
  server.closeAllConnections();
  await closed;
};

/** フォルダを同期するサーバーを起動し、AI に貼る1文を出す。 */
export const serve = async (
  directory: string,
  { cliPath, open, port: portText }: ServeOptions,
): Promise<void> => {
  const handoff = await receiveHandoff();
  const appDirectory = findAppDirectory();
  const version = await readVersion(appDirectory);
  const server = createAppServer(appDirectory);
  await prepareFolder(directory);
  const isPerson = process.stdin.isTTY && process.stdout.isTTY;
  if (handoff === undefined) {
    await welcome(directory, isPerson);
  }
  const key = handoff?.key ?? createSyncKey();
  const { promise: restarted, resolve: restart } = Promise.withResolvers<Restart>();
  const stopFileSync = await startFileSync({
    cliPath,
    directory,
    httpServer: server,
    key,
    onError: reportError,
    update: {
      calls: handoff?.calls ?? [],
      current: version,
      failed: handoff?.failed,
      restart: (nextVersion, nextCliPath, calls) => {
        restart({ calls, cliPath: nextCliPath, version: nextVersion });
      },
    },
  });
  const stop = () => {
    stopFileSync();
    server.close();
    server.closeAllConnections();
  };
  const port = await listen(server, portText);
  const url = `http://${host}:${port}/${toSyncKeyHash(key)}`;
  const guide = toGuidePath(directory);

  process.stdout.write(`Sagyoba: ${url}
${say({ en: "Folder", ja: "ファイルのフォルダ" })}: ${directory}

${await toStartText(guide, isPerson, version, handoff)}`);
  if (open) {
    await openBrowser(url, reportOpenFailure);
  }

  process.once("SIGINT", stop);
  process.once("SIGTERM", stop);
  onParentGone(stop);
  tellReady();

  runInBackground(
    async () => {
      const { calls, ...next } = await restarted;
      process.off("SIGINT", stop);
      process.off("SIGTERM", stop);
      stopFileSync();
      // 同じポートを使うので、閉じ終わってから起動する。
      await stopServer(server);
      const ownCliPath = FilePathSchema.parse(cliPath);
      await restartWith({ ...next, handoff: { calls, key, port } }, directory, ownCliPath);
    },
    (reason) => {
      reportError(String(reason));
      process.exitCode = 1;
    },
  );
};
