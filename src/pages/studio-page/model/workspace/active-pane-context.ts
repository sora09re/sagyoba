import { createContext } from "react";

/** 左右に並べたとき、最後に触ったほうか。ページ全体で受け取るキーは、こちらだけが使う。並べていなければ true。 */
export const ActivePaneContext = createContext(true);
