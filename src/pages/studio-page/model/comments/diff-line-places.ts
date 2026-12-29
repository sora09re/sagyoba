import { t } from "@/shared/lib/i18n";
import type { CommentTarget, CommentThread } from "#shared/comment-log.ts";
import { findDiffRows, toDiffRows, type DiffLinesTarget } from "#shared/diff-lines.ts";
import type { DiffFile } from "#shared/diff-text.ts";
import type { ReviewDraft } from "#shared/review-drafts.ts";
import type { CommentView } from "./comment-view";

/** 差分の行の、画面での ID。同じファイルが2度出てくる差分もあるので、ファイルは順番で指す。 */
export function toDiffLineId(fileIndex: number, rowIndex: number): string {
  return `${fileIndex}:${rowIndex}`;
}

/** コメントを付けた最後の行の ID。吹き出しと印を、その行に出す。今の差分になければ undefined。 */
export function findDiffLineId(
  files: readonly DiffFile[] | undefined,
  on: DiffLinesTarget,
): string | undefined {
  const place = findDiffPlace(files ?? [], on);
  return place && toDiffLineId(place.fileIndex, place.to);
}

/** ファイルの行の中の、続いた所。to も含む。 */
export type RowRange = { readonly from: number; readonly to: number };

/** コメントの付いた行。isOpen は、今開いているか、書いている途中のもの。 */
export type DiffMark = RowRange & { readonly fileIndex: number; readonly isOpen: boolean };

/** 目印を付ける行。解決した会話は、開いているあいだだけ付ける。drafts は、レビューの下書き。 */
export function toDiffMarks(
  files: readonly DiffFile[] | undefined,
  threads: readonly CommentThread[],
  view: CommentView,
  drafts: readonly Pick<ReviewDraft, "on">[] = [],
): readonly DiffMark[] {
  if (files === undefined) return [];
  const toMark = (on: CommentTarget, isOpen: boolean): readonly DiffMark[] => {
    const place = typeof on === "object" && "path" in on ? findDiffPlace(files, on) : undefined;
    return place === undefined ? [] : [{ ...place, isOpen }];
  };
  const saved = threads.flatMap(({ id, isResolved, on }) => {
    const isOpen = view.kind === "thread" && view.id === id;
    return isOpen || !isResolved ? toMark(on, isOpen) : [];
  });
  const all = [...saved, ...drafts.flatMap(({ on }) => toMark(on, false))];
  return view.kind === "draft" ? [...all, ...toMark(view.on, true)] : all;
}

/** コメントを付けた行の、差分の中での場所。 */
function findDiffPlace(files: readonly DiffFile[], on: DiffLinesTarget) {
  return files
    .flatMap((file, fileIndex) => {
      const range = file.path === on.path ? findDiffRows(toDiffRows(file), on) : undefined;
      return range === undefined ? [] : [{ ...range, fileIndex }];
    })
    .at(0);
}

/** 画面に出す、行の名前。 */
export function toDiffLinesLabel({ endLine, endSide, line, path, side }: DiffLinesTarget): string {
  const isBefore = side === "before";
  if (endLine === undefined) {
    return isBefore ? t("{0} の変更前の{1}行目", path, line) : t("{0} の{1}行目", path, line);
  }
  if ((endSide ?? side) !== side) {
    return isBefore
      ? t("{0} の変更前の{1}行目から、変更後の{2}行目まで", path, line, endLine)
      : t("{0} の変更後の{1}行目から、変更前の{2}行目まで", path, line, endLine);
  }
  return isBefore
    ? t("{0} の変更前の{1}〜{2}行目", path, line, endLine)
    : t("{0} の{1}〜{2}行目", path, line, endLine);
}
