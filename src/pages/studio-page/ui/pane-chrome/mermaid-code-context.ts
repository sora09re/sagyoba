import { createContext } from "react";

/** 開いている図の Mermaid のコード。コピーの操作を出さない画面（HTML に埋め込む図など）では undefined。 */
export const MermaidCodeContext = createContext<string | undefined>(undefined);
