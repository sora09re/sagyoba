import type { StudioFile } from "../../../../entities/studio-file";
import type { FileVersion } from "#shared/synced-file.ts";
import type { FileLayout, Subfolder } from "#shared/folders.ts";
import type { FolderKey, SyncedFileName } from "#shared/values.ts";
import {
  toSyncedFileId,
  toNewFileName,
  toSyncedFileName,
  type SyncedFileExtension,
} from "./file-identity";
import {
  markEntrySynced,
  type Entry,
  type FileSyncHost,
  type FileSyncProblem,
} from "./file-sync-entry";
import { isTableFile, keepTableTitle, readTableTitle } from "./table-title";

type EntriesHost = Pick<FileSyncHost, "applyDiagram" | "onProblem" | "records" | "tableTitles">;

/** 同期しているフォルダと、その中のファイルごとの状態。 */
export class FileSyncEntries {
  readonly #entries = new Map<string, Entry>();
  /** この画面で消した図の、消す前の中身。消えたという知らせが届くまで覚えておく。 */
  readonly #forgotten = new Map<string, Pick<Entry, "inFlight" | "remote">>();
  /** 今あるファイルの、入っているフォルダ。 */
  #folders: ReadonlyMap<SyncedFileName, Subfolder | undefined> = new Map();
  readonly #host: EntriesHost;
  #directoryKey: FolderKey | undefined;

  constructor(host: EntriesHost) {
    this.#host = host;
  }

  /** 一度でもサーバーにつながったか。 */
  get isOpen(): boolean {
    return this.#directoryKey !== undefined;
  }

  /** 同じ URL で別のフォルダのサーバーにつながったら、前のフォルダの図は忘れて、書かないようにする。 */
  openDirectory(directoryKey: FolderKey): void {
    if (this.#directoryKey !== undefined && this.#directoryKey !== directoryKey) {
      for (const id of this.#entries.keys()) this.#host.onProblem(id);
      this.#entries.clear();
    }
    this.#forgotten.clear();
    this.#directoryKey = directoryKey;
  }

  /** ファイルの置き場所が分かった。なくなったファイルは、前の場所を覚えておく。 */
  receiveLayout({ places }: Pick<FileLayout, "places">): void {
    this.#folders = new Map(places.map(({ folder, name }) => [name, folder]));
    for (const entry of this.#entries.values())
      if (this.#folders.has(entry.name)) entry.folder = this.#folders.get(entry.name);
  }

  toId(name: SyncedFileName): string {
    return toSyncedFileId(this.#directoryKey, name);
  }

  /** 今つないでいるフォルダの図なら、ファイルの名前を返す。別のフォルダの図なら undefined。 */
  toSyncedName(id: string): SyncedFileName | undefined {
    return toSyncedFileName(id, this.#directoryKey);
  }

  /** 新しい図のファイルを決める。まだ一度もつながっていなければ undefined。 */
  create(
    title: string,
    reservedNames: readonly string[],
    extension?: SyncedFileExtension,
  ): { readonly id: string; readonly name: SyncedFileName } | undefined {
    if (!this.isOpen) return undefined;
    const usedNames = [...this.#entries.values()].map((entry) => entry.name);
    const name = toNewFileName(title, [...usedNames, ...reservedNames], extension);
    const id = this.toId(name);
    // 続けて作った図が、同じ名前にならないようにする。
    this.ensure(id, name);
    return { id, name };
  }

  ensure(id: string, name: SyncedFileName): Entry {
    const entry = this.#entries.get(id) ?? {
      folder: this.#folders.get(name),
      name,
      textByContent: new Map<string, string>(),
    };
    this.#entries.set(id, entry);
    return entry;
  }

  get(id: string): Entry | undefined {
    return this.#entries.get(id);
  }

  /** 保存された図を、これから書くものとして覚える。表の名前は、ファイルの外に残す。 */
  keepSaved(diagram: StudioFile): Entry | undefined {
    const entry = this.#entries.get(diagram.id);
    if (entry === undefined) return undefined;
    keepTableTitle(this.#host.tableTitles, entry.name, diagram);
    entry.desired = diagram;
    return entry;
  }

  /** 残してある名前を表に付ける。名前だけが変わってもファイルは同じままなので、中身とは別に合わせる。 */
  async showTableTitle(name: SyncedFileName): Promise<void> {
    const id = this.toId(name);
    if (!isTableFile(name) || !this.#entries.has(id)) return;
    await this.#host.applyDiagram(id, (current): StudioFile | undefined => {
      const title = readTableTitle(this.#host.tableTitles, name);
      return current?.type === "table" && current.title !== title
        ? { ...current, title }
        : undefined;
    });
  }

  has(id: string): boolean {
    return this.#entries.has(id);
  }

  /** 消した図を、また同期する。 */
  restore(id: string, entry: Entry): void {
    this.#forgotten.delete(id);
    this.#entries.set(id, entry);
  }

  forget(id: string): void {
    const entry = this.#entries.get(id);
    this.#entries.delete(id);
    if (entry === undefined) return;
    this.#forgotten.set(id, { inFlight: entry.inFlight, remote: entry.remote });
    // ファイルの変更を読んでいる途中なら、読み終えても図を作り直さないようにする。
    entry.remote = undefined;
  }

  /** 図を消す前に送られて、消した後に届いた、古い知らせか。 */
  isForgotten({ name, revision, text }: FileVersion): boolean {
    const forgotten = this.#forgotten.get(this.toId(name));
    return (
      forgotten !== undefined &&
      (forgotten.remote?.revision === revision || forgotten.inFlight?.text === text)
    );
  }

  /** 消えたという知らせが届いた。この後に届く同じ名前のファイルは、新しく作られたもの。 */
  confirmRemoval(id: string): void {
    this.#forgotten.delete(id);
  }

  values(): Iterable<Entry> {
    return this.#entries.values();
  }

  /** ファイルと図が一致した。次に開いたときのために、版と図の鍵も残す。 */
  markSynced(id: string, entry: Entry, diagram: StudioFile, file: FileVersion): void {
    const key = markEntrySynced(entry, diagram, file);
    this.#host.records.write(id, { key, revision: file.revision });
  }

  setProblem(id: string, problem?: FileSyncProblem): void {
    const entry = this.#entries.get(id);
    if (entry !== undefined) entry.problem = problem;
    this.#host.onProblem(id, problem);
  }
}
