import type { CommentTarget, CommentThread } from "#shared/comment-log.ts";
import type { DiffFile } from "#shared/diff-text.ts";
import type { ReviewDraft } from "#shared/review-drafts.ts";
import type { CommentView } from "./comment-view";
import { findDiffPlace, type DiffMark } from "@/entities/diff-document";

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
