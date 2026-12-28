import { t } from "../../../shared/lib/i18n";
import {
  fileStartPattern,
  readDiffFiles,
  readDiffSource,
  type DiffFile,
} from "#shared/diff-text.ts";
import type { DiffDocument } from "./markdown-types";

export const untitledDiffTitle = t("インポートした差分");

/** 同期する .diff ファイルを読む。画面では、名前のほかは書き換えない。 */
export function importDiffDocument(text: string): DiffDocument {
  const now = new Date().toISOString();
  return {
    createdAt: now,
    id: crypto.randomUUID(),
    text,
    title: readDiffSource(text).title ?? untitledDiffTitle,
    type: "diff",
    updatedAt: now,
  };
}

/** 名前を変える。名前は先頭の欄にあるので、ファイルの文も変わる。 */
export function renameDiffDocument(document: DiffDocument, title: string): DiffDocument {
  return { ...document, text: writeTitle(document.text, title), title };
}

/** 先頭の欄の名前を書き換える。なければ先頭に足す。差分の行には触らない。 */
function writeTitle(text: string, title: string): string {
  const start = text.search(fileStartPattern);
  const source = start === -1 ? text : text.slice(0, start);
  const line = `# title: ${title}`;
  if (/^# title:/mu.test(source)) {
    return source.replaceAll(/^# title:.*$/gmu, () => line) + text.slice(source.length);
  }
  return `${line}${text.includes("\r\n") ? "\r\n" : "\n"}${text}`;
}

const readFiles = new WeakMap<DiffDocument, readonly DiffFile[]>();

/** 差分の中のファイル。画面のあちこちで使うので、同じ差分は1度だけ読む。 */
export function readDiffDocument(document: DiffDocument): readonly DiffFile[] {
  const files = readFiles.get(document) ?? readDiffFiles(document.text);
  readFiles.set(document, files);
  return files;
}
