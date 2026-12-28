import { hasFlowchartChanges, type FlowchartChanges } from "../../../../entities/flowchart";
import {
  mergeDiagramFile,
  toDiagramFileKey,
  type StudioFile,
} from "../../../../features/studio-file";
import type { FileWriteResult, SyncedFiles } from "#shared/sync-protocol.ts";
import type { FileVersion } from "#shared/synced-file.ts";
import type { SyncedFileName } from "#shared/values.ts";
import { withIdentity } from "./file-identity";
import { canRemoveDiagram, markMissing, removeDiagrams } from "./file-removal";
import { FileSyncEntries } from "./file-sync-entries";
import { importVersion, isUnchanged } from "./file-version";
import {
  forgetOutdatedTexts,
  holdUnconfirmedWrite,
  matchFileSource,
  readDiagram,
  startFromSource,
  startWrite,
  toRestoredEntry,
  type Entry,
  type FileSyncHost,
  type NewFilePlace,
  type SentDiagram,
} from "./file-sync-entry";
import { sendSource, toSentFile, toSourceResult, type SourceWriteResult } from "./source-write";

/**
 * .mmd と .md のファイルを、画面の図とノートに、両方向に同期する。
 * - 画面の編集は、1つずつ順にファイルへ書く。もとにした版がファイルと違えば、サーバーは書かない。
 * - ファイルの変更は、まだ書いていない編集がないときだけ図に重ねる。あるときは上書きせず、止めて選んでもらう。
 * - ファイルが消えたら、まだ書いていない編集がないときだけ図も消す。あるときは残して、選んでもらう。
 */
export class FileSyncSession {
  readonly files: FileSyncEntries;
  readonly #host: FileSyncHost;
  #isConnected = false;

  constructor(host: FileSyncHost) {
    this.files = new FileSyncEntries(host);
    this.#host = host;
  }

  /** 接続が切れた。つながり直すまで送らず、送りかけの中身は次の一覧で書けたかを確かめる。 */
  disconnect(): void {
    this.#isConnected = false;
    for (const entry of this.files.values()) holdUnconfirmedWrite(entry);
  }

  /** サーバーにつながった。今あるファイルを読み、knownIds のうちファイルがない図を片付ける。 */
  async receiveFiles(
    { directoryKey, files }: Pick<SyncedFiles, "directoryKey" | "files">,
    knownIds: readonly string[],
  ): Promise<void> {
    this.files.openDirectory(directoryKey);
    this.#isConnected = true;
    for (const file of files) {
      // 同じ図への適用が重ならないよう、順に読む。
      // oxlint-disable-next-line no-await-in-loop
      await this.#receive(file, false);
    }
    const ids = new Set(files.map((file) => this.files.toId(file.name)));
    const removedIds: string[] = [];
    for (const id of knownIds) {
      const name = this.files.toSyncedName(id);
      if (name === undefined || ids.has(id)) continue;
      // 同じ図への適用が重ならないよう、順に確かめる。
      // oxlint-disable-next-line no-await-in-loop
      if (await this.#receiveAbsence(id, name)) removedIds.push(id);
    }
    await removeDiagrams(this.#host, this.files, removedIds);
  }

  /**
   * 一覧にないファイル。図も消してよければ true を返す。
   * 一度も書いていなければ、切れているあいだに作った図なので、新しく書く。
   */
  async #receiveAbsence(id: string, name: SyncedFileName): Promise<boolean> {
    if (this.#host.records.read(id) !== undefined)
      return canRemoveDiagram(this.#host, this.files, { id, name });
    const unwritten = await readDiagram(this.#host, id);
    if (unwritten !== undefined) this.startFile(unwritten, name);
    return false;
  }

  async receiveFile(file: FileVersion): Promise<void> {
    if (!this.files.isOpen || this.files.isForgotten(file)) return;
    await this.#receive(file, !this.files.has(this.files.toId(file.name)));
  }

  async receiveRemoval(name: SyncedFileName): Promise<void> {
    const id = this.files.toId(name);
    const entry = this.files.get(id);
    this.files.confirmRemoval(id);
    // この画面で消した図は、もう覚えていない。書き込みの途中なら、サーバーの結果に任せる。
    if (entry === undefined || entry.inFlight !== undefined) return;
    if (await canRemoveDiagram(this.#host, this.files, { id, name }))
      await removeDiagrams(this.#host, this.files, [id]);
  }

  async receiveWriteResult(result: FileWriteResult): Promise<void> {
    const id = this.files.toId(result.name);
    const entry = this.files.get(id);
    const sent = entry?.inFlight;
    if (entry === undefined || sent === undefined) return;
    entry.inFlight = undefined;
    if ("finish" in sent) {
      const file = toSentFile(entry, sent, result);
      if (file !== undefined) await this.#apply(id, entry, file, false);
      else if (result.kind === "conflict") markMissing(this.files, { id, name: entry.name });
      // 返事を待つあいだの、図の編集を書く。
      this.#flush(entry);
      sent.finish(toSourceResult(sent, result));
      return;
    }
    await this.#receiveDiagramResult(id, entry, sent, result);
  }

  async #receiveDiagramResult(
    id: string,
    entry: Entry,
    sent: SentDiagram,
    result: FileWriteResult,
  ): Promise<void> {
    if (result.kind === "failed") {
      this.files.setProblem(id, { kind: "failed", message: result.message, name: entry.name });
      return;
    }
    const file = toSentFile(entry, sent, result);
    // 書けたときと、接続が切れる前に送った同じ中身が、もう書かれていたとき。
    if (file?.text === sent.text) {
      this.files.markSynced(id, entry, sent.diagram, file);
      this.#flush(entry);
      return;
    }
    await this.#reportConflict(id, entry);
  }

  /** 画面で直した元のテキストを、そのままファイルに書く。shown は、直す前に見えていたテキスト。 */
  writeSource(id: string, shown: string, next: string): Promise<SourceWriteResult> {
    return sendSource(this.#host, this.files.get(id), {
      canSend: () => this.#isConnected,
      next,
      shown,
    });
  }

  /** 図が保存された。ファイルの図で、ファイルと違っていれば書く。 */
  notifySaved(diagram: StudioFile): void {
    const entry = this.files.keepSaved(diagram);
    if (entry !== undefined) this.#flush(entry);
  }

  /** 新しいファイルとして書く図を受け取る。図は toId(name) の ID で保存しておく。 */
  startFile(
    diagram: StudioFile,
    name: SyncedFileName,
    { folder, source }: NewFilePlace = {},
  ): void {
    const entry = this.files.ensure(diagram.id, name);
    if (folder !== undefined) entry.folder = folder;
    if (source !== undefined) startFromSource(entry, source);
    this.notifySaved(diagram);
  }

  /** 同期が止まったとき、画面の図でファイルを上書きする（なければ作り直す）。 */
  keepDiagram(diagram: StudioFile): void {
    const entry = this.files.get(diagram.id);
    if (entry === undefined) return;
    this.files.setProblem(diagram.id);
    entry.desired = diagram;
    entry.syncedKey = undefined;
    this.#flush(entry);
  }

  /** 同期が止まったとき、ファイルの図を使う。画面の図は「元に戻す」で戻せる。 */
  async keepFile(id: string): Promise<void> {
    const entry = this.files.get(id);
    if (entry?.remote === undefined) return;
    await this.#apply(id, entry, entry.remote, true);
  }

  /** 消した図を忘れる。返した関数に図を渡すと、同じフォルダなら、消す前の書き方でファイルを作り直す。 */
  forget(id: string): (diagram: StudioFile) => void {
    const entry = this.files.get(id);
    const record = this.#host.records.read(id);
    this.files.forget(id);
    this.#host.records.remove(id);
    this.#host.onProblem(id);
    return (diagram) => {
      if (entry === undefined || this.files.toSyncedName(id) === undefined) return;
      if (record !== undefined) this.#host.records.write(id, record);
      this.files.restore(id, toRestoredEntry(entry, diagram));
      this.notifySaved(diagram);
    };
  }

  async #receive(file: FileVersion, isNew: boolean): Promise<void> {
    const id = this.files.toId(file.name);
    const entry = this.files.ensure(id, file.name);
    // 書き込みの途中なら、ぶつかったかどうかはサーバーの結果で分かる。
    if (entry.inFlight !== undefined) return;
    this.#confirmLostWrite(id, entry, file);
    if (entry.remote?.revision === file.revision && entry.problem === undefined) {
      // 切れているあいだの編集があれば、ここで書く。
      this.#flush(entry);
      return;
    }
    entry.remote = file;
    await this.#apply(id, entry, file, false);
    if (isNew && entry.problem === undefined) this.#host.onFileCreated(id);
  }

  /** 接続が切れる前に送った中身が、ファイルに書かれていたら、同期できたことにする。 */
  #confirmLostWrite(id: string, entry: Entry, file: FileVersion): void {
    const { unconfirmed } = entry;
    entry.unconfirmed = undefined;
    if (unconfirmed?.text === file.text)
      this.files.markSynced(id, entry, unconfirmed.diagram, file);
  }

  async #apply(id: string, entry: Entry, file: FileVersion, force: boolean): Promise<void> {
    if (!force && (await isUnchanged(this.#host, this.files, { entry, file, id }))) return;
    const imported = await importVersion(this.#host, this.files, { entry, file, id });
    // 読んでいるあいだに次の変更が届いていたら、そちらに任せる。
    if (imported === undefined || entry.remote !== file) return;
    const record = this.#host.records.read(id);
    const syncedKey = entry.syncedKey ?? record?.key;
    const outcome: { changes?: FlowchartChanges; unsaved?: StudioFile } = {};

    await this.#host.applyDiagram(id, (current): StudioFile | undefined => {
      const currentKey = current === undefined ? undefined : toDiagramFileKey(current);
      const merged = mergeDiagramFile({ code: file.text, current, imported });
      const diagram = withIdentity(merged.diagram, current, id, entry.name);
      const nextKey = toDiagramFileKey(diagram);
      // 図がファイルと同じ中身なら、記録と違ってもぶつかっていない。
      // ほかのタブで作った図や、書けたという返事が届く前に読み直した図がそうなる。
      if (!force && ![undefined, syncedKey, nextKey].includes(currentKey)) {
        outcome.unsaved = current;
        matchFileSource(entry, current, imported, file);
        return undefined;
      }
      forgetOutdatedTexts(entry, current, diagram);
      // 保存の知らせが来る前に記録し、読んだばかりの図をファイルへ書き戻さないようにする。
      this.files.markSynced(id, entry, diagram, file);
      this.files.setProblem(id);
      if (current !== undefined) outcome.changes = merged.changes;
      return currentKey === nextKey ? undefined : diagram;
    });

    this.#finishApply(id, entry, outcome, record?.revision);
  }

  #finishApply(
    id: string,
    entry: Entry,
    { changes, unsaved }: { changes?: FlowchartChanges; unsaved?: StudioFile },
    recordedRevision: string | undefined,
  ): void {
    if (unsaved !== undefined) this.#keepEdits(id, entry, unsaved, recordedRevision);
    if (changes !== undefined && hasFlowchartChanges(changes)) {
      this.#host.onChangesApplied(id, changes);
    }
  }

  /** 書いていない編集がある。ファイルが前回のままなら編集を書き、変わっていれば止めて選んでもらう。 */
  #keepEdits(
    id: string,
    entry: Entry,
    diagram: StudioFile,
    recordedRevision: string | undefined,
  ): void {
    entry.desired = diagram;
    if (entry.remote !== undefined && entry.remote.revision === recordedRevision) {
      this.files.setProblem(id);
      this.#flush(entry);
      return;
    }
    this.files.setProblem(id, { kind: "conflict", name: entry.name });
  }

  async #reportConflict(id: string, entry: Entry): Promise<void> {
    const { remote } = entry;
    if (remote === undefined) {
      this.files.setProblem(id, { kind: "missing", name: entry.name });
      return;
    }
    const imported = await importVersion(this.#host, this.files, { entry, file: remote, id });
    if (imported === undefined || entry.remote !== remote) return;
    matchFileSource(entry, entry.desired, imported, remote);
    this.files.setProblem(id, { kind: "conflict", name: entry.name });
  }

  #flush(entry: Entry): void {
    const request = this.#isConnected ? startWrite(entry) : undefined;
    if (request !== undefined) this.#host.sendWrite(request);
  }
}
