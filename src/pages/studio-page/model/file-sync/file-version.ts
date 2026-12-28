import { toDiagramFileKey, type StudioFile } from "../../../../entities/studio-file";
import type { FileVersion } from "#shared/synced-file.ts";
import type { FileSyncEntries } from "./file-sync-entries";
import { readDiagram, type Entry, type FileSyncHost } from "./file-sync-entry";
import { withTableTitle } from "./table-title";

/** 届いたファイルの1つの版と、その状態。 */
type ReceivedVersion = {
  readonly entry: Entry;
  readonly file: FileVersion;
  readonly id: string;
};

/** 前に一致したときから、ファイルも図も変わっていなければ、読み直さずに一致とする。 */
export async function isUnchanged(
  host: Pick<FileSyncHost, "applyDiagram" | "records">,
  files: FileSyncEntries,
  { entry, file, id }: ReceivedVersion,
): Promise<boolean> {
  const record = host.records.read(id);
  if (record?.revision !== file.revision) return false;
  const current = await readDiagram(host, id);
  if (current === undefined || entry.remote !== file) return false;
  if (toDiagramFileKey(current) !== record.key) return false;
  files.markSynced(id, entry, current, file);
  files.setProblem(id);
  return true;
}

/** ファイルを図として読む。読めなければ知らせて、undefined を返す。 */
export async function importVersion(
  host: Pick<FileSyncHost, "importText" | "tableTitles">,
  files: FileSyncEntries,
  { entry, file, id }: ReceivedVersion,
): Promise<StudioFile | undefined> {
  try {
    return withTableTitle(host.tableTitles, await host.importText(file.text, file.name), file.name);
  } catch (error) {
    if (entry.remote === file) {
      const message = error instanceof Error ? error.message : String(error);
      files.setProblem(id, { kind: "invalid", message, name: entry.name });
    }
    return undefined;
  }
}
