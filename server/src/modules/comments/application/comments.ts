import type { SyncedComments } from "#shared/sync-protocol.ts";
import { forEachInOrder, loopInOrder } from "#shared/in-order.ts";
import { CommentLinesSchema } from "#shared/values.ts";
import type {
  AiName,
  CommentId,
  CommentText,
  StepCount,
  StepsId,
  SyncedFileName,
} from "#shared/values.ts";
import type { Clock } from "../../../shared/clock.ts";
import type { RunInOrder } from "../../../shared/run-in-order.ts";
import { MillisecondsSchema, toWrittenAt } from "../../../shared/values.ts";
import type { Milliseconds } from "../../../shared/values.ts";
import {
  findAnswer,
  findWaitingThreads,
  isStillMine,
  withAddedMessages,
} from "../domain/waiting-threads.ts";
import type { WaitingThread } from "../domain/waiting-threads.ts";
import { createConfirmations } from "./confirmations.ts";
import { createGiving } from "./giving.ts";
import type {
  CommentRepository,
  ConfirmedMessages,
  PresenceRepository,
  ReadFile,
} from "./ports.ts";

const checkInterval = MillisecondsSchema.parse(500);

interface CommentsOptions {
  readonly clock: Clock;
  readonly confirmed: ConfirmedMessages;
  readonly presence: PresenceRepository;
  readonly readFile: ReadFile;
  readonly repository: CommentRepository;
  readonly runInOrder: RunInOrder;
}

interface WaitOptions {
  /** 待つ長さ。なければ、届くまで待つ。 */
  readonly limit?: Milliseconds | undefined;
  readonly name?: AiName | undefined;
  /** 待つのをやめる合図。 */
  readonly signal?: AbortSignal;
}

/** 会話に足す行の中身。返事か、「読んだ」の印か、したことの置き場所。 */
type AiLine =
  | { readonly count: StepCount; readonly of: CommentId; readonly steps: StepsId }
  | { readonly read: CommentId }
  | { readonly reply: CommentId; readonly text: CommentText };

/** ファイルのコメントの行を読む。 */
const createReadText =
  (repository: Pick<CommentRepository, "read">) => async (name: SyncedFileName) => {
    const { text } = await repository.read(name);
    return text;
  };

/** 図に付けたコメントを読み書きし、人の言葉を待つ。 */
export const createComments = ({
  clock,
  confirmed,
  presence,
  readFile,
  repository,
  runInOrder,
}: CommentsOptions) => {
  const append = async (lines: SyncedComments): Promise<void> => {
    await runInOrder(async () => {
      await repository.append(lines);
    });
  };
  const readText = createReadText(repository);
  const { keepConfirmed, ...confirmations } = createConfirmations({
    confirmed,
    repository,
    runInOrder,
  });

  const toGiven = createGiving({ keepConfirmed, readFile });

  return {
    ...confirmations,
    announce: presence.announce,
    append,
    /** AI が応えているあいだに、人が書き足した会話。 */
    findAdded: async (threads: readonly WaitingThread[]): Promise<readonly WaitingThread[]> => {
      const added = await Promise.all(
        threads.map(async (known) => withAddedMessages(known, await readText(known.file))),
      );
      return await toGiven(added.filter((thread) => thread !== undefined));
    },
    /** 渡した会話に name が書いた、最後の返事。会話がもうなければ undefined。 */
    findAnswer: async (waiting: WaitingThread, name: AiName): Promise<CommentId | undefined> =>
      findAnswer(waiting, await readText(waiting.file), name),
    /** まだだれも応えていない、name が担当の会話。 */
    keepMine: async (
      threads: readonly WaitingThread[],
      name: AiName,
    ): Promise<readonly WaitingThread[]> => {
      const states = await Promise.all(
        threads.map(async (waiting) =>
          isStillMine(waiting, await readText(waiting.file), name) ? waiting : undefined,
        ),
      );
      return states.filter((thread) => thread !== undefined);
    },
    list: repository.list,
    move: repository.move,
    read: repository.read,
    readPresence: presence.read,
    /**
     * 人のコメントが届くまで待ち、返事のない会話を返す。時間内に届かないか、やめたら空。
     * AI の道具ごとの仕組みに頼らず、コマンドを1つ実行するだけで待てるようにする。
     */
    waitForThreads: async ({
      limit,
      name,
      signal,
    }: WaitOptions): Promise<readonly WaitingThread[]> => {
      const deadline = limit === undefined ? Infinity : clock.now() + limit;
      return await loopInOrder(async () => {
        // 届くまで、順に読み直す。
        const [logs, ais] = await Promise.all([repository.list(), presence.read()]);
        const now = clock.now();
        const threads = await toGiven(findWaitingThreads(logs, { ais, name, now }));
        if (signal?.aborted === true) {
          return { done: true, value: [] };
        }
        if (threads.length > 0 || now >= deadline) {
          return { done: true, value: threads };
        }
        await clock.sleep(MillisecondsSchema.parse(Math.min(checkInterval, deadline - now)));
        return { done: false };
      });
    },
    /** 会話ごとに、AI の行を足す。 */
    writeAs: async (
      name: AiName,
      threads: readonly WaitingThread[],
      toLine: (thread: WaitingThread) => AiLine,
    ): Promise<void> => {
      await forEachInOrder(threads, async (waiting) => {
        const at = toWrittenAt(clock.now());
        const line = JSON.stringify({ at, by: "ai", name, ...toLine(waiting) });
        // 同じファイルに書くことがあるので、順に足す。
        await append({ name: waiting.file, text: CommentLinesSchema.parse(`${line}\n`) });
      });
    },
  };
};

export type Comments = ReturnType<typeof createComments>;
