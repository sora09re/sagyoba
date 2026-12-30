import { use, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { PaneToolsContext } from "./pane-tools-context";

/** 中身ごとのボタンを、画面の上の1本の帯に出す。帯のない所では、書いた場所に出す。 */
export function PaneTools({ children }: { readonly children: ReactNode }) {
  const place = use(PaneToolsContext);
  if (place === undefined) return children;
  return place.element !== undefined && createPortal(children, place.element);
}
