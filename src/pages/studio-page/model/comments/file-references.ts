import type { CommentMessage } from "#shared/comment-log.ts";
import type { Subfolder } from "#shared/folders.ts";
import type { CommentId, FileText, SyncedFileName } from "#shared/values.ts";
import type { CommentLogs } from "../../../../shared/api";
import type { LinkedFile } from "../../../../shared/ui/file-links";
import { toReadableLine } from "../readable-line";
import { readCommentLog } from "./read-comment-log";

type ReferencePlace = {
  /** 参照しているファイル。 */
  readonly file: LinkedFile;
  /** 名前が書いてある行。 */
  readonly text: string;
};

/** ほかのファイルの文か、そこに付いたコメントに、ファイルの名前が書いてある所。 */
export type FileReference =
  | (ReferencePlace & {
      readonly isResolved: boolean;
      readonly kind: "comment";
      readonly message: CommentMessage;
      readonly threadId: CommentId;
    })
  | (ReferencePlace & { readonly kind: "text"; readonly lineNumber: number });

type FindFileReferencesInput = {
  readonly fileName: SyncedFileName;
  readonly files: readonly LinkedFile[];
  /** ファイルが入っているフォルダ。`仕事/order.mmd` のように書いたものも数える。 */
  readonly folder?: Subfolder | undefined;
  readonly logs: CommentLogs;
  readonly received: ReadonlyMap<SyncedFileName, { readonly text: FileText }>;
};

/** ファイルを参照している所。リンクだけでなく、文の中に書いた名前も拾う。自分の中のものは出さない。 */
export function findFileReferences({
  fileName,
  files,
  folder,
  logs,
  received,
}: FindFileReferencesInput): readonly FileReference[] {
  const isMentioned = createMentionFinder(
    fileName,
    files.map(({ name }) => name),
    folder,
  );
  return files
    .filter(({ name }) => name !== fileName)
    .flatMap((file) =>
      findInText(file, toReferringText(file, received), isMentioned).concat(
        findInComments(file, logs, isMentioned),
      ),
    );
}

/** 差分はほかの場所のコードなので、中に出てくる名前は、このフォルダのファイルへの参照ではない。 */
function toReferringText(
  { name }: LinkedFile,
  received: FindFileReferencesInput["received"],
): string {
  return name.endsWith(".diff") ? "" : (received.get(name)?.text ?? "");
}

type IsMentioned = (text: string) => boolean;

function findInText(
  file: LinkedFile,
  text: string,
  isMentioned: IsMentioned,
): readonly FileReference[] {
  if (!isMentioned(text)) return [];
  return text
    .split("\n")
    .flatMap((line, index) =>
      isMentioned(line)
        ? [{ file, kind: "text" as const, lineNumber: index + 1, text: toReadableLine(line) }]
        : [],
    );
}

/** 1つの会話からは、最後に参照したコメントだけを出す。 */
function findInComments(
  file: LinkedFile,
  logs: CommentLogs,
  isMentioned: IsMentioned,
): readonly FileReference[] {
  const log = logs.get(file.name);
  if (log === undefined) return [];
  return readCommentLog(file.name, log).threads.flatMap(({ id, isResolved, messages }) => {
    const message = messages.findLast(({ text }) => isMentioned(text));
    const line = message?.text.split("\n").find((part) => isMentioned(part));
    if (message === undefined || line === undefined) return [];
    const text = toReadableLine(line);
    return [{ file, isResolved, kind: "comment" as const, message, text, threadId: id }];
  });
}

/** 名前が書いてあるかを調べる関数を作る。`old order.mmd` のような、別のファイルの長い名前の一部は数えない。 */
function createMentionFinder(
  fileName: SyncedFileName,
  names: readonly SyncedFileName[],
  folder: Subfolder | undefined,
): IsMentioned {
  const name = fileName.normalize("NFC");
  const prefix = folder === undefined ? "" : `${folder.normalize("NFC")}/`;
  const longerNames = names
    .map((other) => other.normalize("NFC"))
    .filter((other) => other !== name && other.includes(name));
  return (written) => {
    const text = toPlainText(written);
    for (let index = text.indexOf(name); index !== -1; index = text.indexOf(name, index + 1)) {
      const isPart = longerNames.some((longer) => isInside(text, index, name, longer));
      const start = text.endsWith(prefix, index) ? index - prefix.length : index;
      if (!isPart && isWholeName(text, start, text.slice(start, index + name.length))) return true;
    }
    return false;
  };
}

/** 前後に、名前か場所の続きがないか。`docs/order.mmd` は、ほかのフォルダのファイルなので数えない。 */
function isWholeName(text: string, index: number, name: string): boolean {
  const before = text.slice(Math.max(0, index - 3), index);
  const after = text.slice(index + name.length, index + name.length + 2);
  const isStart = /(?:^|[^\w./\\-])(?:\.\/)?$/u.test(before);
  return isStart && !/^(?:[\w-]|\.\w)/u.test(after);
}

function isInside(text: string, index: number, name: string, longer: string): boolean {
  const offset = longer.indexOf(name);
  return text.startsWith(longer, index - offset);
}

/** リンクの `%20` などを元の文字に戻す。濁点の持ち方もそろえる。 */
function toPlainText(text: string): string {
  return text
    .replaceAll(/(?:%[\da-f]{2})+/giu, (encoded) => {
      try {
        return decodeURIComponent(encoded);
      } catch {
        return encoded;
      }
    })
    .normalize("NFC");
}
