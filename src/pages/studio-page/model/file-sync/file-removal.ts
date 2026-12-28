import type { SyncedFileName } from "#shared/values.ts";
import { toDiagramFileKey } from "../../../../features/studio-file";
import type { FileSyncEntries } from "./file-sync-entries";
import { readDiagram, type FileSyncHost } from "./file-sync-entry";

/** ほかの場所で消えたファイルと、その図。 */
type MissingFile = { readonly id: string; readonly name: SyncedFileName };

/** ファイルが消えたことを知らせ、図を残すかを選んでもらう。 */
export function markMissing(files: FileSyncEntries, { id, name }: MissingFile): void {
  const entry = files.ensure(id, name);
  entry.remote = undefined;
  files.setProblem(id, { kind: "missing", name });
}

/** ファイルが消えた図を、消してよいか。書いていない編集があれば、残して選んでもらう。 */
export async function canRemoveDiagram(
  host: Pick<FileSyncHost, "applyDiagram" | "records">,
  files: FileSyncEntries,
  { id, name }: MissingFile,
): Promise<boolean> {
  const syncedKey = files.get(id)?.syncedKey ?? host.records.read(id)?.key;
  const current = await readDiagram(host, id);
  if (current === undefined || toDiagramFileKey(current) === syncedKey) return true;
  markMissing(files, { id, name });
  return false;
}

/** ファイルが消えた図を忘れて、画面からも消す。 */
export async function removeDiagrams(
  host: Pick<FileSyncHost, "onFilesRemoved" | "onProblem" | "records">,
  files: FileSyncEntries,
  ids: readonly string[],
): Promise<void> {
  if (ids.length === 0) return;
  for (const id of ids) {
    files.forget(id);
    // もう消えているので、この後に届く同じ名前のファイルは、新しく作られたもの。
    files.confirmRemoval(id);
    host.records.remove(id);
    host.onProblem(id);
  }
  await host.onFilesRemoved(ids);
}
