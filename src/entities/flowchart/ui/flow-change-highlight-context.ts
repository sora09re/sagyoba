import { createContext } from "react";

/** ファイルの変更で変わった要素。キャンバスで少しのあいだ光らせる。 */
export type FlowChangeHighlight = {
  readonly edgeIds: readonly string[];
  readonly groupIds: readonly string[];
  readonly nodeIds: readonly string[];
};

const noFlowChangeHighlight: FlowChangeHighlight = {
  edgeIds: [],
  groupIds: [],
  nodeIds: [],
};

export const FlowChangeHighlightContext = createContext(noFlowChangeHighlight);
