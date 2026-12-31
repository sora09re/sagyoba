import { createContext, type ReactNode } from "react";
import type { DiffLinesTarget } from "#shared/diff-lines.ts";
import type { DiffMark } from "../../model/comments/diff-line-places";

/** ノートの中の道具から、選んでいる文にコメントを書き始める。コメントを使えない所では undefined。 */
export const StartCommentContext = createContext<(() => void) | undefined>(undefined);

/** HTML の道具から、渡した文でファイルの全体に会話を始める。コメントを書けない所では undefined。 */
export const SendCommentContext = createContext<((text: string) => void) | undefined>(undefined);

/** 図の中の道具から、その ID の要素にコメントを書き始める。コメントを使えない所では undefined。 */
export const CommentOnElementContext = createContext<((id: string) => void) | undefined>(undefined);

/** AI の返事を、開いているスクラップの投稿に足す。スクラップでなければ undefined。 */
export const KeepInScrapContext = createContext<((text: string) => void) | undefined>(undefined);

/** 差分の行に、コメントを書き始める。コメントを使えない所では undefined。 */
export const CommentOnLinesContext = createContext<((on: DiffLinesTarget) => void) | undefined>(
  undefined,
);

/** 差分の、コメントの付いた行。 */
export const DiffMarksContext = createContext<readonly DiffMark[]>([]);

/** その ID のカードか行に付いたコメントの印を描く。付いていないときと、印を図の上に重ねる所では、undefined を返す。 */
export const CardPinsContext = createContext<((id: string) => ReactNode) | undefined>(undefined);
