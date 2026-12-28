import type { CommentLog, CommentMessage } from "#shared/comment-log.ts";
import type { SyncedFile } from "#shared/synced-file.ts";
import type { CommentId } from "#shared/values.ts";
import { toReadableLine } from "../readable-line";
import { toComparable } from "../../../../shared/lib/storage";

/** ファイルの文の1行か、コメントの1行。 */
type PassagePlace =
  | {
      readonly isResolved: boolean;
      readonly kind: "comment";
      readonly message: CommentMessage;
      readonly threadId: CommentId;
    }
  | { readonly kind: "text"; readonly lineNumber: number };

export type Passage = PassagePlace & {
  /** 比べるための文。書いたままの文と、記号を外した文の両方を入れる。 */
  readonly comparable: string;
  readonly raw: string;
  readonly readable: string;
};

/** 探すための行と、その全部をつなげた文。つなげた文で先に確かめて、含まないファイルの行は調べない。 */
export type Passages = { readonly comparable: string; readonly lines: readonly Passage[] };

const noPassages: Passages = { comparable: "", lines: [] };

/**
 * 文字を打つたびに作り直さないよう、届いたファイルとコメントごとに覚えておく。
 * 変わったファイルは別のオブジェクトで届くので、そのファイルだけを作り直す。使わなくなれば消える。
 */
const textPassages = new WeakMap<SyncedFile, Passages>();
const commentPassages = new WeakMap<CommentLog, Passages>();

export function readTextPassages(file: SyncedFile | undefined): Passages {
  if (file === undefined) return noPassages;
  const known = textPassages.get(file);
  if (known !== undefined) return known;
  const passages = toPassages(
    toWrittenText(file)
      .split("\n")
      .map((line, index) => [line, { kind: "text", lineNumber: index + 1 }]),
  );
  textPassages.set(file, passages);
  return passages;
}

export function readCommentPassages(log: CommentLog): Passages {
  const known = commentPassages.get(log);
  if (known !== undefined) return known;
  const passages = toPassages(
    log.threads.flatMap(({ id, isResolved, messages }) =>
      messages.flatMap((message) =>
        message.text
          .split("\n")
          .map((line) => [line, { isResolved, kind: "comment", message, threadId: id }] as const),
      ),
    ),
  );
  commentPassages.set(log, passages);
  return passages;
}

function toPassages(lines: readonly (readonly [string, PassagePlace])[]): Passages {
  const passages = lines.flatMap(([line, place]) => {
    const raw = line.normalize("NFC").trim();
    if (raw === "") return [];
    const readable = toReadableLine(raw);
    const comparable = toComparable(raw === readable ? raw : `${raw}\n${readable}`);
    return [{ ...place, comparable, raw, readable }];
  });
  return { comparable: passages.map(({ comparable }) => comparable).join("\n"), lines: passages };
}

/** 人が読む文だけにする。行の番号が変わらないよう、消した所の改行は残す。 */
function toWrittenText({ name, text }: SyncedFile): string {
  if (name.endsWith(".html")) return toHtmlText(text);
  if (name.endsWith(".diff")) return text;
  // 箱の位置や、画面の種類を表す行は、Sagyoba が書いたもの。
  return text.replaceAll(
    /^[ \t]*(?:%%[ \t]*(?:layout[ \t]|sagyoba-mode:)|<!-- sagyoba-mode:).*$/gmu,
    "",
  );
}

const entities: Readonly<Record<string, string>> = {
  "&amp;": "&",
  "&gt;": ">",
  "&lt;": "<",
  "&nbsp;": " ",
  "&quot;": '"',
};

function toHtmlText(html: string): string {
  return html
    .replaceAll(/<(?<tag>style|script)\b[\s\S]*?<\/\k<tag>\s*>|<!--[\s\S]*?-->/giu, keepLineBreaks)
    .replaceAll(/<\/?[a-z!][^>]*>/giu, keepLineBreaks)
    .replaceAll(/&(?:amp|gt|lt|nbsp|quot);/gu, (entity) => entities[entity] ?? entity);
}

function keepLineBreaks(removed: string): string {
  return removed.replaceAll(/[^\n]+/gu, "");
}
