import { createContext, type ReactNode } from "react";

/** ノートの中の道具から、選んでいる文にコメントを書き始める。コメントを使えない所では undefined。 */
export const StartCommentContext = createContext<(() => void) | undefined>(undefined);

/** 図の中の道具から、その ID の要素にコメントを書き始める。コメントを使えない所では undefined。 */
export const CommentOnElementContext = createContext<((id: string) => void) | undefined>(undefined);

/** その ID のカードか行に付いたコメントの印を描く。付いていないときと、印を図の上に重ねる所では、undefined を返す。 */
export const CardPinsContext = createContext<((id: string) => ReactNode) | undefined>(undefined);

/** その文を、新しいコメントとしてすぐに送る。送れないあいだは undefined。 */
export const SendCommentContext = createContext<((text: string) => void) | undefined>(undefined);
