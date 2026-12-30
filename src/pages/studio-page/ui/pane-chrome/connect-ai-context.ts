import { createContext } from "react";

const noGuide: (() => void) | undefined = undefined;

/** AI をつなぐ方法を開く。つながっている AI がいるか、同期していなければ undefined。 */
export const ConnectAiContext = createContext<(() => void) | undefined>(noGuide);
