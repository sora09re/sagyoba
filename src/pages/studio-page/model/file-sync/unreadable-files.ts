import type { FileLayout } from "#shared/folders.ts";
import type { FolderKey } from "#shared/values.ts";
import type { StudioFileSummary } from "../../../../entities/studio-file";
import { t } from "../../../../shared/lib/i18n";
import { isListed } from "./file-identity";
import type { FileSyncProblem } from "./file-sync-entry";

export type UnreadableFile = { readonly message: string; readonly name: string };

/** まだ一度も図として読めていないファイル。図の一覧には出ないので、理由と一緒に見せる。 */
export function toUnreadableFiles(
  problems: ReadonlyMap<string, FileSyncProblem>,
  studioFiles: readonly StudioFileSummary[],
  directoryKey: FolderKey | undefined,
): readonly UnreadableFile[] {
  const diagramIds = new Set(studioFiles.map((diagram) => diagram.id));
  return [...problems].flatMap(([id, problem]) =>
    problem.kind === "invalid" && !diagramIds.has(id) && isListed(id, directoryKey)
      ? [{ message: problem.message, name: problem.name }]
      : [],
  );
}

/** 名前がほかのフォルダのファイルと同じなので、読まなかったファイル。 */
export function toRepeatedFiles(layout: FileLayout | undefined): readonly UnreadableFile[] {
  return (layout?.repeated ?? []).map(({ folder, name }) => ({
    message: t("同じ名前のファイルが、ほかのフォルダにもあります。名前を変えると表示されます。"),
    name: folder === undefined ? name : `${folder}/${name}`,
  }));
}
