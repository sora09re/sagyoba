import { aiKinds, aiLabels } from "#shared/ai-settings.ts";
import { parseCommentLog, type CommentLog, type CommentThread } from "#shared/comment-log.ts";
import {
  AiNameSchema,
  type AiName,
  type CommentLines,
  type SyncedFileName,
} from "#shared/values.ts";

type ReadLog = { readonly log: CommentLog; readonly text: CommentLines };

const readLogs = new Map<SyncedFileName, ReadLog>();

/**
 * ファイルのコメントを読む。中身が前と同じなら、前に読んだものを返す。
 * 画面は描くたびに全部のファイルのコメントを使うので、変わったファイルだけを読み直す。
 */
export function readCommentLog(fileName: SyncedFileName, text: CommentLines): CommentLog {
  const last = readLogs.get(fileName);
  if (last?.text === text) return last.log;
  const log = parseCommentLog(text);
  readLogs.set(fileName, { log, text });
  return log;
}

/** つながっている AI、この画面から呼べる AI、このファイルに書いたことのある AI の名前。 */
export function toKnownAiNames(
  aiNames: readonly AiName[],
  threads: readonly CommentThread[],
): readonly AiName[] {
  const authors = threads.flatMap(({ messages }) =>
    messages.flatMap((message) => (message.by === "ai" ? (message.name ?? []) : [])),
  );
  const callable = aiKinds.map((kind) => AiNameSchema.parse(aiLabels[kind]));
  return [...new Set([...aiNames, ...callable, ...authors])];
}
