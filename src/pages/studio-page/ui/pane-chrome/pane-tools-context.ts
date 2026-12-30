import { createContext } from "react";

export type PaneToolsPlace = {
  /** 画面の上の帯の、ボタンを並べる所。帯がまだなければ undefined。 */
  readonly element: HTMLElement | undefined;
};

/** 上に帯のない所では undefined。 */
export const PaneToolsContext = createContext<PaneToolsPlace | undefined>(undefined);
