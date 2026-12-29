import { createContext, type ReactNode } from "react";

/** 狭い画面で、左の画面の帯の左端に出す、メニューを開くボタン。広い画面では undefined。 */
export const MenuButtonContext = createContext<ReactNode>(undefined);
