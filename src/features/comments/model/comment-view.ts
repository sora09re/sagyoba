import type { CommentTarget } from "#shared/comment-log.ts";
import type { CommentId } from "#shared/values.ts";

/** 図に重ねて開いている、コメントか編集の画面。 */
export type CommentView =
  | { readonly kind: "closed" }
  /** 付ける所を選んでいる途中。 */
  | { readonly hoveredId: string | undefined; readonly kind: "picking" }
  | { readonly kind: "draft"; readonly on: CommentTarget }
  /** 選んだ要素の編集。 */
  | { readonly kind: "edit" }
  | { readonly kind: "list" }
  /** ためた下書きを見直して、まとめて頼む。 */
  | { readonly kind: "review" }
  | {
      readonly id: CommentId;
      /** 続けてノートに書くときと、指で使う画面で読むときは、返信の欄にフォーカスを移さない。 */
      readonly isFocusKept: boolean;
      /** 通知から開いた。ファイルが出た後に、コメントの付いた文も見せる。 */
      readonly isRequested?: boolean;
      readonly kind: "thread";
    };

export const closedCommentView: CommentView = { kind: "closed" };
