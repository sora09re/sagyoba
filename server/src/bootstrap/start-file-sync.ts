import { createHash } from "node:crypto";
import type { EventEmitter } from "node:events";
import { AppVersionSchema, FolderKeySchema, FolderPathSchema } from "#shared/values.ts";
import type { SyncKey } from "#shared/values.ts";
import type { AppInfo } from "#shared/app-updates.ts";
import packageJson from "../../../package.json" with { type: "json" };
import { isSyncKey } from "../adapters/sync-key.ts";
import { systemClock } from "../adapters/system-clock.ts";
import { toAnswerDirectory } from "../modules/answers/infrastructure/answer-repository.ts";
import { toCommentDirectory } from "../modules/comments/infrastructure/comment-repository.ts";
import { openInternalFolder } from "../adapters/internal-folder.ts";
import { ShellWordSchema, toAiGuide, toNodeCommand } from "../modules/guide/public.ts";
import { createWatchFolder } from "../modules/sync/infrastructure/watch-folder.ts";
import { createWatchTree } from "../modules/sync/infrastructure/watch-tree.ts";
import { createSyncServer } from "../modules/sync/presentation/sync-server.ts";
import { runMessage, watchChanges } from "../modules/sync/public.ts";
import type { MessageSource } from "../modules/sync/public.ts";
import { createNpmPackage, isRunByNpx } from "../modules/updates/infrastructure/npm-package.ts";
import { createUpdates } from "../modules/updates/public.ts";
import type { Restart } from "../modules/updates/public.ts";
import { createWorkspace } from "./workspace.ts";

interface FileSyncOptions {
  /** コメントを待つコマンドの本体（server/src/main.ts）の場所。AI が読む説明に書く。 */
  readonly cliPath: string;
  readonly directory: string;
  readonly httpServer: Pick<EventEmitter, "off" | "on">;
  /** つないでよい画面が知っている合言葉。 */
  readonly key: SyncKey;
  readonly onError: (message: string) => void;
  /** 新しい版で起動し直す。なければ、画面から更新できない。 */
  readonly restart?: Restart;
}

/** AI に案内するコマンド。 */
const toCommand = (...words: readonly string[]) =>
  toNodeCommand(
    words.map((word) => ShellWordSchema.parse(word)),
    process.platform,
  );

/** 新しい版の確認と更新。signal で、途中の npm も止める。 */
const createUpdateParts = (
  { cliPath, restart }: Pick<FileSyncOptions, "cliPath" | "restart">,
  signal: AbortSignal,
  onError: (error: unknown) => void,
): Pick<MessageSource, "app" | "updates"> => {
  const app: AppInfo = {
    canInstall: restart !== undefined && isRunByNpx(cliPath),
    version: AppVersionSchema.parse(packageJson.version),
  };
  return { app, updates: createUpdates({ app, npm: createNpmPackage(signal), onError, restart }) };
};

/**
 * フォルダの .mmd と .md のファイルとブラウザの図を、WebSocket で同期する。
 * 開発サーバー（Vite）と、配布するコマンドの両方で使う。返した関数で止める。
 */
export const startFileSync = async (options: FileSyncOptions): Promise<() => void> => {
  const { cliPath, directory, httpServer, key, onError } = options;
  const reportError = (error: unknown) => {
    onError(`[file-sync] ${String(error)}`);
  };
  const { prepare, ...workspace } = createWorkspace(directory, reportError);
  await openInternalFolder(directory);
  await workspace.files.list();
  await prepare(
    toAiGuide({
      start: toCommand(cliPath, directory),
      wait: toCommand(cliPath, "wait", directory),
    }),
  );
  const stopped = new AbortController();
  const source: MessageSource = {
    ...workspace,
    ...createUpdateParts(options, stopped.signal, reportError),
    directory: FolderPathSchema.parse(directory),
    directoryKey: FolderKeySchema.parse(
      createHash("sha256").update(directory).digest("hex").slice(0, 8),
    ),
  };
  const server = createSyncServer({
    hasKey: (subprotocol) => isSyncKey(subprotocol, key),
    httpServer,
    onError: reportError,
    run: async (message) => await runMessage(message, source),
  });
  const stopWatching = watchChanges(
    {
      clock: systemClock,
      onError: reportError,
      source,
      watchAnswers: createWatchFolder(toAnswerDirectory(directory)),
      watchComments: createWatchFolder(toCommentDirectory(directory)),
      watchFiles: createWatchTree(directory, async () => {
        const { folders } = await workspace.files.readLayout();
        return folders.map((folder) => folder.path);
      }),
    },
    server.broadcast,
  );

  const stopSchedules = workspace.schedules.start();
  const stopDelayedComments = workspace.delayedComments.start();
  const stopTrash = workspace.trash.start();

  return () => {
    stopped.abort();
    stopSchedules();
    stopDelayedComments();
    stopTrash();
    workspace.calls.stop();
    stopWatching();
    server.stop();
  };
};
