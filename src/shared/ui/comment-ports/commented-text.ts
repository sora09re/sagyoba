import type { CommentTarget } from "#shared/comment-log.ts";

/** ノートか HTML の中の文。before と after は、同じ文がほかにもあるときに見分けるための、前後の文。 */
export type QuotedText = {
  readonly after?: string | undefined;
  readonly before?: string | undefined;
  readonly quote: string;
};

/** コメントの付いた文。id は会話の ID で、書きかけのコメントなら undefined。 */
export type CommentedText = QuotedText & { readonly id: string | undefined };

/** 選んだ所の、コメントのボタンを出す位置。 */
export type ShownSelection = {
  readonly bottom: number;
  /** そのコメントが、選んでいる所に付いているか。 */
  readonly isCommentedBy: (on: CommentTarget) => boolean;
  readonly top: number;
  readonly x: number;
};

/** 選んでいる文と、画面での位置。 */
export type QuoteSelection = QuotedText & {
  readonly bottom: number;
  /** この文が、選んでいる所を指しているか。 */
  readonly isAt: (text: QuotedText) => boolean;
  readonly top: number;
  readonly x: number;
};
