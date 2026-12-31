import { createHash } from "node:crypto";
import type { EventEmitter } from "node:events";
import { loopInOrder } from "#shared/in-order.ts";
import { FolderKeySchema, FolderPathSchema } from "#shared/values.ts";
import type { AppVersion, SyncKey } from "#shared/values.ts";
import type { AiRequest } from "#shared/sync-protocol.ts";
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
import { createNpmReleases } from "../modules/updates/infrastructure/npm-releases.ts";
import { createUpdates } from "../modules/updates/public.ts";
import { runInBackground } from "../shared/run-in-background.ts";
import { MillisecondsSchema } from "../shared/values.ts";
import type { FilePath } from "../shared/values.ts";
import { createWorkspace } from "./workspace.ts";

/** 新しい版への更新に使うもの。開発サーバーでは更新しないので、渡さない。 */
interface UpdateOptions {
  /** 更新の前に呼んでいた AI。もう一度呼ぶ。 */
  readonly calls: readonly AiRequest[];
  readonly current: AppVersion;
  readonly failed: AppVersion | undefined;
  readonly restart: (version: AppVersion, cliPath: FilePath, calls: readonly AiRequest[]) => void;
}

interface FileSyncOptions {
  /** コメントを待つコマンドの本体（server/src/main.ts）の場所。AI が読む説明に書く。 */
  readonly cliPath: string;
  readonly directory: string;
  readonly httpServer: Pick<EventEmitter, "off" | "on">;
  /** つないでよい画面が知っている合言葉。 */
  readonly key: SyncKey;
  readonly onError: (message: string) => void;
  readonly update?: UpdateOptions | undefined;
}

/** AI に案内するコマンド。 */
const toCommand = (...words: readonly string[]) =>
  toNodeCommand(
    words.map((word) => ShellWordSchema.parse(word)),
    process.platform,
  );

type Workspace = Pick<ReturnType<typeof createWorkspace>, "calls" | "comments" | "schedules">;

/** この画面から呼んだ AI が、返事か予定の途中か。ターミナルの AI は、起動し直しても止まらない。 */
const isAiWorking = async ({ calls, comments, schedules }: Workspace): Promise<boolean> => {
  const [{ names }, ais] = await Promise.all([calls.read(), comments.readPresence()]);
  return (
    schedules.isRunning() ||
    ais.some(({ name, state }) => state === "working" && name !== undefined && names.includes(name))
  );
};

/** AI が抜けるのを待つ、1回の長さと回数。抜けないときも、いつまでも待たない。 */
const leaveInterval = MillisecondsSchema.parse(50);

const maxLeaveChecks = 100;

/** 呼んだ AI を帰し、もう一度呼ぶための頼みを返す。抜ける前に呼び直すと、別の名前になってしまう。 */
const dismissAll = async ({ calls }: Pick<Workspace, "calls">): Promise<readonly AiRequest[]> => {
  const requests = calls.listRequests();
  calls.stop();
  let count = 0;
  await loopInOrder(async () => {
    if (count >= maxLeaveChecks || calls.listRequests().length === 0) {
      return { done: true, value: undefined };
    }
    // 1回ずつ間をあけて確かめる。
    await systemClock.sleep(leaveInterval);
    count += 1;
    return { done: false };
  });
  return requests;
};

const createFolderUpdates = (
  { current, failed, restart }: UpdateOptions,
  workspace: Workspace,
  onError: (error: unknown) => void,
) =>
  createUpdates({
    clock: systemClock,
    current,
    failed,
    isBusy: async () => await isAiWorking(workspace),
    onError,
    releases: createNpmReleases(),
    restart: async (version, cliPath) => {
      restart(version, cliPath, await dismissAll(workspace));
    },
  });

/**
 * フォルダの .mmd と .md のファイルとブラウザの図を、WebSocket で同期する。
 * 開発サーバー（Vite）と、配布するコマンドの両方で使う。返した関数で止める。
 */
export const startFileSync = async ({
  cliPath,
  directory,
  httpServer,
  key,
  onError,
  update,
}: FileSyncOptions): Promise<() => void> => {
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
  const updates =
    update === undefined ? undefined : createFolderUpdates(update, workspace, reportError);
  const source: MessageSource = {
    ...workspace,
    directory: FolderPathSchema.parse(directory),
    directoryKey: FolderKeySchema.parse(
      createHash("sha256").update(directory).digest("hex").slice(0, 8),
    ),
    updates,
  };
  const server = createSyncServer({
    greeting:
      update === undefined ? undefined : { data: { version: update.current }, type: "version" },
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
  const stopUpdates = updates?.watch();
  for (const request of update?.calls ?? []) {
    runInBackground(async () => {
      await workspace.calls.call(request);
    }, reportError);
  }

  return () => {
    stopUpdates?.();
    stopSchedules();
    stopDelayedComments();
    stopTrash();
    workspace.calls.stop();
    stopWatching();
    server.stop();
  };
};
