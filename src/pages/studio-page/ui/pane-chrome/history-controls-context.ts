import { createContext } from "react";

export type HistoryControls = {
  readonly canRedo: boolean;
  readonly canUndo: boolean;
  readonly onRedo: () => void;
  readonly onUndo: () => void;
};

/** 図の編集の履歴。履歴を持たない画面（HTML に埋め込む図など）では undefined。 */
export const HistoryControlsContext = createContext<HistoryControls | undefined>(undefined);
