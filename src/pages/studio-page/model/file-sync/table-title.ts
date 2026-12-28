import type { StudioFile } from "../../../../entities/studio-file";
import type { Answers } from "#shared/sync-protocol.ts";
import { AnswerKeySchema, AnswerTextSchema, type SyncedFileName } from "#shared/values.ts";
import type { AnswerStore } from "../../../../shared/api";
import { toFileStem } from "./file-identity";

/** 表に付けた名前の置き場所。TSV には名前を書く所がないので、色を付ける列と同じ所に残す。 */
export type TableTitleStore = Pick<AnswerStore, "read" | "write">;

const titleKey = AnswerKeySchema.parse("title");

/** HTML では、同じ名前の入力欄に書いた文かもしれないので、表だけで使う。 */
export function isTableFile(name: string): boolean {
  return name.endsWith(".tsv");
}

/** 表に付けた名前。付けていなければ、ファイルの名前。 */
export function readTableTitle(store: TableTitleStore, name: SyncedFileName): string {
  const title = store.read(name)[titleKey];
  return typeof title === "string" && title.trim() !== "" ? title : toFileStem(name);
}

/** 画面で変えた表の名前を残す。 */
export function keepTableTitle(store: TableTitleStore, name: SyncedFileName, file: StudioFile) {
  if (file.type !== "table" || file.title === readTableTitle(store, name)) return;
  store.write({ answers: { [titleKey]: AnswerTextSchema.parse(file.title) }, name });
}

/** 読んだファイルが表なら、残してある名前を付ける。 */
export function withTableTitle(
  store: TableTitleStore,
  file: StudioFile,
  name: SyncedFileName,
): StudioFile {
  return file.type === "table" ? { ...file, title: readTableTitle(store, name) } : file;
}

/** 複製に写すもの。複製には別の名前が付くので、表の名前は写さない。 */
export function toCopiedAnswers(name: SyncedFileName, answers: Answers): Answers {
  return isTableFile(name)
    ? Object.fromEntries(Object.entries(answers).filter(([key]) => key !== titleKey))
    : answers;
}
