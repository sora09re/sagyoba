import type { SyncedFileName } from "#shared/values.ts";
import type { StudioFileSummary } from "../../../../features/studio-file";
import { toFileName } from "../file-sync/file-identity";

/** コメントからリンクできる、同じフォルダのファイル。 */
export type LinkedFile = {
  readonly name: SyncedFileName;
  readonly title: string;
};

const maxCandidates = 8;

/** 一覧のうち、ファイルと同期しているもの。 */
export function toLinkedFiles(
  studioFiles: readonly Pick<StudioFileSummary, "id" | "title">[],
): readonly LinkedFile[] {
  return studioFiles.flatMap(({ id, title }) => {
    const name = toFileName(id);
    return name === undefined ? [] : [{ name, title }];
  });
}

/** @ の後ろの文字を、名前かタイトルに含むファイル。 */
export function findLinkedFiles(
  files: readonly LinkedFile[],
  query: string,
): readonly LinkedFile[] {
  const part = toComparable(query);
  return files
    .filter(({ name, title }) => [name, title].some((text) => toComparable(text).includes(part)))
    .slice(0, maxCandidates);
}

/** リンクに書かれた名前のファイル。Mac では濁点の持ち方が違う名前になることがあるので、そろえて比べる。 */
export function findLinkedFile(files: readonly LinkedFile[], name: string): LinkedFile | undefined {
  return files.find((file) => file.name.normalize("NFC") === name.normalize("NFC"));
}

/** ファイルへの Markdown のリンク。日本語は読めるまま残し、リンクを壊す文字だけを変える。 */
export function toFileLink({ name, title }: LinkedFile): string {
  const label = title.replaceAll(/[[\]\\*`<]/gu, String.raw`\$&`);
  const href = name.replaceAll(
    /[\s()%#?<>&*_`[\]]/gu,
    (character) => `%${toHexBytes(character).join("%")}`,
  );
  return `[${label}](${href})`;
}

function toHexBytes(character: string): readonly string[] {
  return [...new TextEncoder().encode(character)].map((byte) =>
    byte.toString(16).toUpperCase().padStart(2, "0"),
  );
}

function toComparable(text: string): string {
  return text.normalize("NFC").toLocaleLowerCase();
}
