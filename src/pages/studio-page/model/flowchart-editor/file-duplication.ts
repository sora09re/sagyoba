import {
  toFileKind,
  retitleFileCopy,
  type StudioFile,
  type StudioFileRepository,
} from "../../../../features/studio-file";
import type { SyncedFileName } from "#shared/values.ts";
import { t } from "../../../../shared/lib/i18n";
import { readCommentLog } from "../comments/read-comment-log";
import { markCopySeen } from "../comments/seen-messages";
import { toFileExtension } from "../file-sync/file-identity";
import { sendCommentCopy } from "../file-sync/file-sync-transport";
import type { SessionController } from "../file-sync/session-controller";
import { toCopiedAnswers } from "../file-sync/table-title";

export type FileDuplicationInput = {
  readonly controller: Pick<SessionController, "answerStore" | "commentLogStore" | "session">;
  /** 元に戻せる図のファイルの名前。複製には使わない。 */
  readonly deletedFileNames: readonly SyncedFileName[];
  readonly onCreated: (copy: StudioFile) => void;
  readonly repository: StudioFileRepository;
  /** 一覧に出ているファイル。 */
  readonly studioFiles: readonly Pick<StudioFile, "title">[];
};

/** ファイルを、同じフォルダに複製して開く。 */
export function createFileDuplication({
  controller,
  deletedFileNames,
  onCreated,
  repository,
  studioFiles,
}: FileDuplicationInput) {
  const { session } = controller;
  return async (id: string): Promise<void> => {
    const original = await repository.get(id);
    if (original === undefined) return;
    const title = toCopyTitle(
      original.title,
      studioFiles.map((file) => file.title),
    );
    const entry = session.files.get(id);
    const file = session.files.create(title, deletedFileNames, toFileExtension(original));
    const copy = await repository.save({
      ...retitleFileCopy(original, title),
      createdAt: new Date().toISOString(),
      id: file?.id ?? crypto.randomUUID(),
    });
    if (file !== undefined) {
      // 図に出ない行（色やコメント）も残るよう、元のファイルの書き方を引き継ぐ。
      session.startFile(copy, file.name, { folder: entry?.folder, source: entry?.source });
      if (entry !== undefined) copyAttachments(controller, original, entry.name, file.name);
    }
    onCreated(copy);
  };
}

/**
 * HTML の中で選んだものと、会話のノートで話したことを写す。
 * ほかのファイルのコメントは、元のファイルを直す頼みなので写さない。
 */
function copyAttachments(
  { answerStore, commentLogStore }: FileDuplicationInput["controller"],
  original: StudioFile,
  from: SyncedFileName,
  to: SyncedFileName,
): void {
  const answers = toCopiedAnswers(from, answerStore.read(from));
  if (Object.keys(answers).length > 0) answerStore.write({ answers, name: to });
  if (toFileKind(original) !== "chat") return;
  markCopySeen(to, readCommentLog(from, commentLogStore.read(from)).threads);
  sendCommentCopy(from, to);
}

/** 「注文のコピー」のような名前。もうあれば、番号を付ける。 */
function toCopyTitle(title: string, usedTitles: readonly string[]): string {
  const first = t("{0}のコピー", title);
  let copyTitle = first;
  for (let index = 2; usedTitles.includes(copyTitle); index += 1) copyTitle = `${first} ${index}`;
  return copyTitle;
}
