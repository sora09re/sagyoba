import {
  alignDiagramFile,
  moveDiagramFileText,
  toDiagramContentKey,
  toDiagramFileKey,
  writeDiagramFileText,
  type StudioFile,
  type DiagramFileSource,
} from "../../../../entities/studio-file";
import type { FlowchartChanges } from "../../../../entities/flowchart";
import type { FileVersion, FileWriteRequest } from "#shared/synced-file.ts";
import type { Subfolder } from "#shared/folders.ts";
import { FileTextSchema, type FileText, type SyncedFileName } from "#shared/values.ts";
import type { SyncRecordStorage } from "./sync-record-storage";
import type { TableTitleStore } from "./table-title";

export type FileSyncProblem =
  | { readonly kind: "conflict"; readonly name: SyncedFileName }
  | { readonly kind: "failed" | "invalid"; readonly message: string; readonly name: SyncedFileName }
  | { readonly kind: "missing"; readonly name: SyncedFileName };

export type FileSyncHost = {
  readonly applyDiagram: (
    id: string,
    update: (current: StudioFile | undefined) => StudioFile | undefined,
  ) => Promise<void>;
  readonly importText: (text: string, name: string) => Promise<StudioFile>;
  readonly onChangesApplied: (id: string, changes: FlowchartChanges) => void;
  readonly onFileCreated: (id: string) => void;
  readonly onFilesRemoved: (ids: readonly string[]) => Promise<void>;
  readonly onProblem: (id: string, problem?: FileSyncProblem) => void;
  readonly records: SyncRecordStorage;
  readonly sendWrite: (request: FileWriteRequest) => void;
  readonly tableTitles: TableTitleStore;
};

export type NewFilePlace = {
  readonly folder?: Subfolder;
  readonly source?: DiagramFileSource;
};

export type SentDiagram = { readonly diagram: StudioFile; readonly text: FileText };

export type SourceWriteResult =
  | { readonly kind: "busy" | "changed" | "written" }
  | { readonly kind: "failed" | "invalid"; readonly message: string };

export type SentSource = {
  readonly finish: (result: SourceWriteResult) => void;
  readonly text: FileText;
};

export type Entry = {
  readonly textByContent: Map<string, string>;
  source?: DiagramFileSource;
  readonly name: SyncedFileName;
  folder?: Subfolder;
  desired?: StudioFile;
  inFlight?: SentDiagram | SentSource;
  problem?: FileSyncProblem;
  unconfirmed?: SentDiagram;
  remote?: FileVersion;
  syncedKey?: string;
};

export async function readDiagram(
  host: Pick<FileSyncHost, "applyDiagram">,
  id: string,
): Promise<StudioFile | undefined> {
  const outcome: { diagram?: StudioFile } = {};
  await host.applyDiagram(id, (current): StudioFile | undefined => {
    outcome.diagram = current;
    return undefined;
  });
  return outcome.diagram;
}

export function markEntrySynced(entry: Entry, diagram: StudioFile, file: FileVersion): string {
  entry.remote = file;
  entry.source = { diagram, text: file.text };
  entry.syncedKey = toDiagramFileKey(diagram);
  entry.textByContent.set(toDiagramContentKey(diagram), file.text);
  return entry.syncedKey;
}

export function matchFileSource(
  entry: Entry,
  current: StudioFile | undefined,
  imported: StudioFile,
  file: FileVersion,
): void {
  entry.source = { diagram: alignDiagramFile(current, imported), text: file.text };
}

export function startFromSource(entry: Entry, source: DiagramFileSource): void {
  entry.source = source;
  entry.textByContent.set(toDiagramContentKey(source.diagram), source.text);
}

export function forgetOutdatedTexts(
  entry: Entry,
  current: StudioFile | undefined,
  next: StudioFile,
): void {
  if (current !== undefined && toDiagramContentKey(current) === toDiagramContentKey(next)) {
    entry.textByContent.clear();
  }
}

export function holdUnconfirmedWrite(entry: Entry): void {
  const { inFlight } = entry;
  if (inFlight === undefined) return;
  entry.inFlight = undefined;
  if ("finish" in inFlight) inFlight.finish({ kind: "busy" });
  else entry.unconfirmed = inFlight;
}

export function startWrite(entry: Entry): FileWriteRequest | undefined {
  const { desired, folder, inFlight, name, problem, remote, syncedKey } = entry;
  if (desired === undefined || inFlight !== undefined || problem !== undefined) return undefined;
  if (toDiagramFileKey(desired) === syncedKey) return undefined;
  const text = toText(entry, desired);
  entry.inFlight = { diagram: desired, text };
  return { baseRevision: remote?.revision, folder, name, text };
}

export function toRestoredEntry(entry: Entry, diagram: StudioFile): Entry {
  return {
    folder: entry.folder,
    name: entry.name,
    source: entry.source,
    textByContent: new Map([
      ...entry.textByContent,
      [toDiagramContentKey(diagram), toText(entry, diagram)],
    ]),
  };
}

function toText(entry: Entry, diagram: StudioFile): FileText {
  const sameContentText = entry.textByContent.get(toDiagramContentKey(diagram));

  return FileTextSchema.parse(
    sameContentText === undefined
      ? writeDiagramFileText(diagram, entry.source)
      : moveDiagramFileText(sameContentText, diagram),
  );
}
