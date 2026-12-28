import { isUntitledImport, type StudioFile } from "../../../../features/studio-file";
import { isWrittenDocument } from "../../../../entities/flowchart";
import { toComparableName, type FileLayout } from "#shared/folders.ts";
import { SyncedFileNameSchema, type FolderKey, type SyncedFileName } from "#shared/values.ts";

const fileIdPrefix = "file:";

/** ファイルと同期する図の ID。フォルダが違えば、同じ名前でも別の図になる。 */
export function toSyncedFileId(directoryKey: FolderKey | undefined, name: string): string {
  return `${toDirectoryPrefix(directoryKey)}${name}`;
}

/** 同じフォルダの図の ID に共通する、はじめの部分。 */
function toDirectoryPrefix(directoryKey: FolderKey | undefined): string {
  return `${fileIdPrefix}${directoryKey ?? ""}:`;
}

/** 図の ID からファイルの名前を出す。ファイルと同期しない図なら undefined。 */
export function toFileName(id: string): SyncedFileName | undefined {
  if (!id.startsWith(fileIdPrefix)) return undefined;
  return SyncedFileNameSchema.safeParse(id.slice(id.indexOf(":", fileIdPrefix.length) + 1)).data;
}

/** 今つないでいるフォルダの図なら、ファイルの名前を返す。つながる前や、別のフォルダの図なら undefined。 */
export function toSyncedFileName(
  id: string,
  directoryKey: FolderKey | undefined,
): SyncedFileName | undefined {
  return directoryKey !== undefined && id.startsWith(toDirectoryPrefix(directoryKey))
    ? toFileName(id)
    : undefined;
}

/** 一覧に出す図か。ブラウザには前に開いたフォルダの図も残るので、今のフォルダのものだけを出す。 */
export function isListed(id: string, directoryKey: FolderKey | undefined): boolean {
  return (
    directoryKey === undefined ||
    !id.startsWith(fileIdPrefix) ||
    id.startsWith(toDirectoryPrefix(directoryKey))
  );
}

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
