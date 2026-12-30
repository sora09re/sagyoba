import {
  alignDiagramFile,
  moveDiagramFileText,
  toDiagramContentKey,
  toDiagramFileKey,
  writeDiagramFileText,
  type StudioFile,
  type DiagramFileSource,
  type FlowchartChanges,
} from "../../../../entities/flowchart";
import type { FileVersion, FileWriteRequest } from "#shared/synced-file.ts";
import type { Subfolder } from "#shared/folders.ts";
import { FileTextSchema, type FileText, type SyncedFileName } from "#shared/values.ts";
import type { SyncRecordStorage } from "./sync-record-storage";
import type { TableTitleStore } from "./table-title";

/** 同期が止まっている理由。どちらの版を使うかは、ユーザーが選ぶ。 */
export type FileSyncProblem =
  | { readonly kind: "conflict"; readonly name: SyncedFileName }
  | { readonly kind: "failed" | "invalid"; readonly message: string; readonly name: SyncedFileName }
  | { readonly kind: "missing"; readonly name: SyncedFileName };

export type FileSyncHost = {
  /**
   * ファイルの図を、今の図に重ねて保存する。update には、まだ保存が終わっていない編集も含む最新の図を渡す。
   * update が undefined を返したら、何も変えない。
   */
  readonly applyDiagram: (
    id: string,
    update: (current: StudioFile | undefined) => StudioFile | undefined,
  ) => Promise<void>;
  readonly importText: (text: string, name: string) => Promise<StudioFile>;
  readonly onChangesApplied: (id: string, changes: FlowchartChanges) => void;
  /** 同期を始めた後に、新しいファイルができた。 */
  readonly onFileCreated: (id: string) => void;
  /** ほかの場所で消され、書いていない編集もない図を、画面からも消す。 */
  readonly onFilesRemoved: (ids: readonly string[]) => Promise<void>;
  readonly onProblem: (id: string, problem?: FileSyncProblem) => void;
  readonly records: SyncRecordStorage;
  readonly sendWrite: (request: FileWriteRequest) => void;
  readonly tableTitles: TableTitleStore;
};

/** 新しいファイルを作る所と、もとにするテキスト。 */
export type NewFilePlace = {
  readonly folder?: Subfolder;
  readonly source?: DiagramFileSource;
};

/** 図から作って送った中身。 */
export type SentDiagram = { readonly diagram: StudioFile; readonly text: FileText };

/** 画面で直した元のテキストを、書いた結果。changed は、直しているあいだにファイルが変わっていた。 */
export type SourceWriteResult =
  | { readonly kind: "busy" | "changed" | "written" }
  | { readonly kind: "failed" | "invalid"; readonly message: string };

/** 画面で直した元のテキスト。図には、書けてから重ねる。 */
export type SentSource = {
  readonly finish: (result: SourceWriteResult) => void;
  readonly text: FileText;
};

/** 同期しているファイル1つの状態。 */
export type Entry = {
  /** 中身ごとの、最後に見たテキスト。元に戻したときに、書き方も含めて元のテキストに戻す。 */
  readonly textByContent: Map<string, string>;
  /** 最後に図として読めたファイルと、その図。図の ID は画面の図とそろえる。 */
  source?: DiagramFileSource;
  readonly name: SyncedFileName;
  /** 最後に知った、入っているフォルダ。なくなったファイルを作り直すときに、同じ所へ戻す。 */
  folder?: Subfolder;
  desired?: StudioFile;
  inFlight?: SentDiagram | SentSource;
  problem?: FileSyncProblem;
  /** 送った後に接続が切れ、書けたか分からない中身。 */
  unconfirmed?: SentDiagram;
  /** ディスクにある、最後に知ったファイル。 */
  remote?: FileVersion;
  /** ファイルと図が最後に一致したときの図。 */
  syncedKey?: string;
};

/** 今の図（まだ保存が終わっていない編集も含む）を、変えずに読む。 */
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

/** ファイルと図が一致したことを覚え、図の鍵を返す。 */
export function markEntrySynced(entry: Entry, diagram: StudioFile, file: FileVersion): string {
  entry.remote = file;
  entry.source = { diagram, text: file.text };
  entry.syncedKey = toDiagramFileKey(diagram);
  entry.textByContent.set(toDiagramContentKey(diagram), file.text);
  return entry.syncedKey;
}

/** まだ重ねていないファイルの図を、画面の図と対応付ける。 */
export function matchFileSource(
  entry: Entry,
  current: StudioFile | undefined,
  imported: StudioFile,
  file: FileVersion,
): void {
  entry.source = { diagram: alignDiagramFile(current, imported), text: file.text };
}

/** インポートしたテキストを、新しいファイルの書き方として覚える。コメントや色も、そのままファイルに残る。 */
export function startFromSource(entry: Entry, source: DiagramFileSource): void {
  entry.source = source;
  entry.textByContent.set(toDiagramContentKey(source.diagram), source.text);
}

/**
 * 図に出ない行（色やコメント）だけがファイルで変わったら、前のテキストを忘れる。
 * 覚えたままだと、元に戻したときに、その変更を古いテキストで消してしまう。
 */
export function forgetOutdatedTexts(
  entry: Entry,
  current: StudioFile | undefined,
  next: StudioFile,
): void {
  if (current !== undefined && toDiagramContentKey(current) === toDiagramContentKey(next)) {
    entry.textByContent.clear();
  }
}

/** 送りかけの中身を、書けたか分からないものとして残す。 */
export function holdUnconfirmedWrite(entry: Entry): void {
  const { inFlight } = entry;
  if (inFlight === undefined) return;
  entry.inFlight = undefined;
  // 元のテキストは、書けていれば、つながり直したときにファイルの変更として届く。
  if ("finish" in inFlight) inFlight.finish({ kind: "busy" });
  else entry.unconfirmed = inFlight;
}

/** まだ書いていない編集があれば、書く内容を決めて送りかけにする。返事を待つあいだは次を送らない。 */
export function startWrite(entry: Entry): FileWriteRequest | undefined {
  const { desired, folder, inFlight, name, problem, remote, syncedKey } = entry;
  if (desired === undefined || inFlight !== undefined || problem !== undefined) return undefined;
  if (toDiagramFileKey(desired) === syncedKey) return undefined;
  const text = toText(entry, desired);
  entry.inFlight = { diagram: desired, text };
  return { baseRevision: remote?.revision, folder, name, text };
}

/**
 * 消した図を戻すときの状態。ファイルはもうないので、新しく書く。
 * 中身は、消す前のファイルの書き方（色やコメントも含む）のままにする。
 */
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

/** 図をファイルのテキストにする。前に見た中身なら、そのときの書き方を使う。 */
function toText(entry: Entry, diagram: StudioFile): FileText {
  const sameContentText = entry.textByContent.get(toDiagramContentKey(diagram));

  return FileTextSchema.parse(
    sameContentText === undefined
      ? writeDiagramFileText(diagram, entry.source)
      : moveDiagramFileText(sameContentText, diagram),
  );
}
