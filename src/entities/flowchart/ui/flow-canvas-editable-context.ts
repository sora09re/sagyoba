import { createContext } from "react";

/**
 * キャンバスで図の中身を変えられるか。false のときは位置を動かすことだけができ、
 * 名前の編集、線の編集と削除、グループの操作の欄を出さない。
 */
export const FlowCanvasEditableContext = createContext(true);
