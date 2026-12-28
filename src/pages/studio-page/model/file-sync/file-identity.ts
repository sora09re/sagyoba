import { isUntitledImport } from "../../../../shared/lib/mermaid";
import { isWrittenDocument, type StudioFile } from "../../../../entities/studio-file";
import { toComparableName, type FileLayout } from "#shared/folders.ts";
import { SyncedFileNameSchema, type SyncedFileName } from "#shared/values.ts";
import { isListed, toFileName, toSyncedFileId, toSyncedFileName } from "../../../../shared/api";

export { isListed, toFileName, toSyncedFileId, toSyncedFileName };

/** 図の ID と作成日時は今の図のものを使う。タイトルは、ファイルに書かれていなければ今のものを使う。 */
export function withIdentity(
  diagram: StudioFile,
  current: StudioFile | undefined,
  id: string,
  name: string,
): StudioFile {
  return {
    ...diagram,
    createdAt: current?.createdAt ?? diagram.createdAt,
    id,
    title: isUntitledImport(diagram) ? toUntitledName(current, name) : diagram.title,
  };
}

function toUntitledName(current: StudioFile | undefined, name: string): string {
  return current === undefined || isWrittenDocument(current) ? toFileStem(name) : current.title;
}

/** 拡張子を除いた、ファイルの名前。 */
export function toFileStem(name: string): string {
  return name.replace(/\.(?:diff|html|md|mmd|tsv)$/u, "");
}

export type SyncedFileExtension = "diff" | "html" | "md" | "mmd" | "tsv";

export function toFileExtension({ type }: Pick<StudioFile, "type">): SyncedFileExtension {
  if (type === "diff" || type === "html") return type;
  if (type === "table") return "tsv";
  return type === "markdown" ? "md" : "mmd";
}

/**
 * 新しい図のファイルの名前を、タイトルから決める。
 * 大文字と小文字や、濁点の持ち方だけが違う名前は、同じファイルになる環境があるので避ける。
 */
export function toNewFileName(
  title: string,
  usedNames: Iterable<string>,
  extension: SyncedFileExtension = "mmd",
): SyncedFileName {
  const used = new Set([...usedNames].map((name) => toComparableName(name)));
  const stem =
    title
      .replaceAll(/[/\\.\p{Cc}]+/gu, " ")
      .trim()
      .slice(0, 80) || "diagram";
  let name = `${stem}.${extension}`;
  for (let index = 2; used.has(toComparableName(name)); index += 1) {
    name = `${stem}-${index}.${extension}`;
  }
  return SyncedFileNameSchema.parse(name);
}

/** 図のフォルダから見た、ファイルの場所。 */
export function toFilePath(
  layout: FileLayout | undefined,
  name: SyncedFileName | undefined,
): string | undefined {
  const folder = layout?.places.find((place) => place.name === name)?.folder;
  return folder === undefined || name === undefined ? name : `${folder}/${name}`;
}
