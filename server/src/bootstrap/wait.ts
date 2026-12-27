import { existsSync } from "node:fs";
import { AiNameSchema } from "#shared/values.ts";
import { say } from "../adapters/system-language.ts";
import { MillisecondsSchema } from "../shared/values.ts";
import { createInstructionsStore } from "../modules/ai-calls/infrastructure/ai-instructions.ts";
import { toInstructionsLine } from "../modules/ai-calls/public.ts";
import { toCommentDirectory } from "../modules/comments/infrastructure/comment-repository.ts";
import { openInternalFolder } from "../adapters/internal-folder.ts";
import { toThreadLine } from "../modules/comments/public.ts";
import { createFolderComments } from "./workspace.ts";

export const defaultWaitSeconds = 3600;

interface WaitOptions {
  readonly name?: string | undefined;
  readonly timeout?: string | undefined;
}

/** 人のコメントが届くまで待ち、AI が読む文にして返す。時間内に届かなければ undefined。 */
export const waitForComments = async (
  directory: string,
  timeoutSeconds: number,
  name?: string,
): Promise<string | undefined> => {
  const threads = await createFolderComments(directory).waitForThreads({
    limit: MillisecondsSchema.parse(timeoutSeconds * 1000),
    name: AiNameSchema.safeParse(name).data,
  });
  if (threads.length === 0) {
    return undefined;
  }
  // 待っているあいだに変えた指示も渡せるよう、コメントが届いてから読む。
  const instructions = toInstructionsLine(await createInstructionsStore(directory).read());
  return [
    ...(instructions === undefined ? [] : [instructions]),
    ...threads.map((thread) => toThreadLine(thread)),
  ].join("\n");
};

/** AI が使う、コメントを待つコマンド。 */
export const wait = async (directory: string, { name, timeout }: WaitOptions): Promise<void> => {
  const seconds = timeout === undefined ? defaultWaitSeconds : Number(timeout);
  if (!Number.isFinite(seconds) || seconds < 0) {
    throw new Error(
      say({
        en: "Give --timeout a number of seconds.",
        ja: "--timeout には秒数を指定してください。",
      }),
    );
  }
  await openInternalFolder(directory);
  if (!existsSync(toCommentDirectory(directory))) {
    throw new Error(
      say({
        en: `${directory} has not been opened in Sagyoba yet.`,
        ja: `${directory} は、まだ Sagyoba で開いていません。`,
      }),
    );
  }
  const presence = await createFolderComments(directory).announce(
    AiNameSchema.safeParse(name).data,
  );
  for (const [signal, code] of [
    ["SIGHUP", 129],
    ["SIGINT", 130],
    ["SIGTERM", 143],
  ] as const) {
    process.once(signal, () => {
      presence.leave();
      // 待つのを止められたときは、すぐに終える。
      process.exit(code);
    });
  }
  const comments = await waitForComments(directory, seconds, name);
  if (comments === undefined) {
    presence.leave();
  } else {
    await presence.startWorking();
  }
  // 読むのは AI なので、説明のファイルと同じ英語で書く。
  process.stdout.write(
    `${comments ?? "No new comments yet. Run this command again to keep waiting."}\n`,
  );
};
