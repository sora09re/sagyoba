import { createContext } from "react";

/** 図の中の道具から、選んでいる要素の編集の吹き出しを開く。編集できるものを選んでいなければ undefined。 */
export const EditElementContext = createContext<(() => void) | undefined>(undefined);
