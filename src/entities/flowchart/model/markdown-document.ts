import { diffLines } from "diff";
import { t } from "../../../shared/lib/i18n";
import type { MarkdownDocument, WrittenDocument } from "./markdown-types";

import { untitledImportTitles } from "./untitled-import";

const headingPattern = /^ {0,3}#{1,6}[ \t]+(?<title>.+?)(?:[ \t]+#+)?[ \t]*$/du;
const fencePattern = /^ {0,3}(?:```|~~~)/u;

/** 「新規作成」から作る、空のノート。作るときに、見出しを付けた名前にする。 */
export const markdownTemplate: MarkdownDocument = {
  createdAt: "",
  id: "markdown-template",
  text: t("# ノート\n\n"),
  title: t("ノート"),
  type: "markdown",
  updatedAt: "",
};

/** 会話だけのノートに付ける印。Markdown のコメントなので、ほかの道具では見えない。 */
const chatMark = "<!-- sagyoba-mode: chat -->";

/** 「新規作成」から作る、AI との会話だけのノート。話したことは、コメントと同じファイルに残る。 */
export const chatTemplate: MarkdownDocument = {
  ...markdownTemplate,
  id: "chat-template",
  text: `# ${t("会話")}\n\n${chatMark}\n`,
  title: t("会話"),
};

/** カンバンとして出すノートに付ける印。 */
const kanbanMark = "<!-- sagyoba-mode: kanban -->";

/** 「新規作成」から作る、カンバン。見出しが列、その下の項目がカードになる。 */
export const kanbanTemplate: MarkdownDocument = {
  ...markdownTemplate,
  id: "kanban-template",
  text: `# ${t("カンバン")}\n\n${kanbanMark}\n\n## ${t("未着手")}\n\n## ${t("作業中")}\n\n## ${t("完了")}\n`,
  title: t("カンバン"),
};

/** スクラップとして出すノートに付ける印。 */
const scrapMark = "<!-- sagyoba-mode: scrap -->";

/** 「新規作成」から作る、スクラップ。日時の見出しごとに、投稿として並べる。 */
export const scrapTemplate: MarkdownDocument = {
  ...markdownTemplate,
  id: "scrap-template",
  text: `# ${t("スクラップ")}\n\n${scrapMark}\n`,
  title: t("スクラップ"),
};

/** コードの中などに書いた印と間違えないよう、最初の見出しのすぐ後だけを見る。 */
export function readNoteKind(text: string): "chat" | "kanban" | "note" | "scrap" {
  const lines = text.split(/\r?\n/u).filter((line) => line.trim() !== "");
  const marks = new Set(lines.slice(0, 2).map((line) => line.trim()));
  if (marks.has(chatMark)) return "chat";
  if (marks.has(scrapMark)) return "scrap";
  return marks.has(kanbanMark) ? "kanban" : "note";
}

/** 同期する .md ファイルを読む。見出しがなければ、名前はファイルの名前から決める。 */
export function importMarkdownDocument(text: string): MarkdownDocument {
  const now = new Date().toISOString();
  return {
    createdAt: now,
    id: crypto.randomUUID(),
    text,
    title: readMarkdownTitle(text) ?? untitledImportTitles.markdown,
    type: "markdown",
    updatedAt: now,
  };
}

export function createMarkdownFromTemplate(
  template: MarkdownDocument,
  input: { readonly id: string; readonly now: string; readonly title: string },
): MarkdownDocument {
  return {
    ...template,
    createdAt: input.now,
    id: input.id,
    text: template.text.replace(/^# .*$/mu, () => `# ${input.title}`),
    title: input.title,
    updatedAt: input.now,
  };
}

/**
 * 画面で書いた文を反映する。shown は、書く前に画面に出ていた文。
 * 書いているあいだにファイルの変更が届いていたら、書いたところだけを重ね、届いた変更を消さない。
 */
export function editMarkdownText(
  document: MarkdownDocument,
  shown: string,
  next: string,
): MarkdownDocument {
  const usesCrlf = document.text.includes("\r\n");
  const merged = mergeTextEdit(document.text.replaceAll("\r\n", "\n"), shown, next);
  const text = usesCrlf ? merged.replaceAll("\n", "\r\n") : merged;
  if (text === document.text) return document;
  return { ...document, text, title: readMarkdownTitle(text) ?? document.title };
}

/** カンバンのカードやスクラップの投稿を変える。いつも今の文をもとに変えるので、届いた変更を消さない。 */
export function editNoteDocument(
  document: MarkdownDocument,
  edit: (text: string) => string,
): MarkdownDocument {
  const text = document.text.replaceAll("\r\n", "\n");
  return editMarkdownText(document, text, edit(text));
}

/** 名前を変える。名前は最初の見出しなので、見出しを書き換える。なければ先頭に足す。 */
export function renameMarkdownDocument(
  document: MarkdownDocument,
  title: string,
): MarkdownDocument {
  const heading = findMarkdownHeading(document.text);
  const newline = document.text.includes("\r\n") ? "\r\n" : "\n";
  const text =
    heading === undefined
      ? `# ${title}${newline}${newline}${document.text}`
      : document.text.slice(0, heading.start) + title + document.text.slice(heading.end);
  return { ...document, text, title: readMarkdownTitle(text) ?? title };
}

/** 複製したノートに名前を付ける。見出しがなければ、名前はファイルの名前から決まるので、文は変えない。 */
export function retitleMarkdownCopy(document: MarkdownDocument, title: string): MarkdownDocument {
  return findMarkdownHeading(document.text) === undefined
    ? { ...document, title }
    : renameMarkdownDocument(document, title);
}

type TextChange = { readonly end: number; readonly inserted: string; readonly start: number };

/** shown から next への書き換えを、current に重ねる。同じところが変わっていたら、書いたほうを残す。 */
function mergeTextEdit(current: string, shown: string, next: string): string {
  if (current === shown) return next;
  const own = toSpanningChange(shown, next);
  const others = toTextChanges(shown, current);
  const before = others.filter(({ end, start }) => end <= own.start && start < own.end);
  const after = others.filter(({ start }) => start >= own.end);
  return [...before, own, ...after].reduceRight(
    (text, change) => replaceRange(text, change),
    shown,
  );
}

export function toTextChanges(before: string, after: string): readonly TextChange[] {
  let position = 0;
  return diffLines(before, after).flatMap(({ added, removed, value }, index, parts) => {
    const start = position;
    if (!added) position += value.length;
    if (removed) {
      const next = parts.at(index + 1);
      return [toSpanningChange(value, next?.added === true ? next.value : "", start)];
    }
    const isReplacing = index > 0 && parts[index - 1].removed;
    return added && !isReplacing ? [{ end: start, inserted: value, start }] : [];
  });
}

function toSpanningChange(before: string, after: string, beforeStart = 0): TextChange {
  const limit = Math.min(before.length, after.length);
  let start = 0;
  while (start < limit && before[start] === after[start]) start += 1;
  let tail = 0;
  while (tail < limit - start && before.at(-1 - tail) === after.at(-1 - tail)) tail += 1;
  return {
    end: beforeStart + before.length - tail,
    inserted: after.slice(start, after.length - tail),
    start: beforeStart + start,
  };
}

function replaceRange(text: string, { end, inserted, start }: TextChange): string {
  return text.slice(0, start) + inserted + text.slice(end);
}

/** 最初の見出し。コードの中の「#」は見出しにしない。 */
function readMarkdownTitle(text: string): string | undefined {
  return findMarkdownHeading(text)?.title;
}

/** 最初の見出しの文と、文の中の位置。 */
function findMarkdownHeading(
  text: string,
): { readonly end: number; readonly start: number; readonly title: string } | undefined {
  let isInFence = false;
  let lineStart = 0;
  for (const rawLine of text.split("\n")) {
    const line = rawLine.replace(/\r$/u, "");
    if (fencePattern.test(line)) isInFence = !isInFence;
    const place = isInFence ? undefined : headingPattern.exec(line)?.indices?.groups?.title;
    if (place !== undefined) {
      const [start, end] = place;
      return { end: lineStart + end, start: lineStart + start, title: line.slice(start, end) };
    }
    lineStart += rawLine.length + 1;
  }
  return undefined;
}

/** 文が同じかを比べる鍵。長い文をそのまま残さないよう、短い値にする。 */
export function toTextKey({ text, type }: WrittenDocument): string {
  let high = 0xdeadbeef;
  let low = 0x41c6ce57;
  for (let index = 0; index < text.length; index += 1) {
    // サロゲートの片方ずつでもよいので、1文字分の値を順に混ぜる。
    // oxlint-disable-next-line unicorn/prefer-code-point
    const code = text.charCodeAt(index);
    high = Math.imul(high ^ code, 2654435761);
    low = Math.imul(low ^ code, 1597334677);
  }
  return `${type} ${text.length} ${(high >>> 0).toString(36)} ${(low >>> 0).toString(36)}`;
}
