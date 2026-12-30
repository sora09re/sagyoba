import type {
  FlowchartDiagram,
  FlowchartEdgeBend,
  FlowchartEdgeEndpoint,
  FlowchartPosition,
  SelectedElement,
} from "../../../../entities/flowchart";
import type { NodePositionUpdate } from "../../model/flowchart-editor/use-node-position-draft";
import type { RemoveCanvasElementsInput } from "./flow-canvas-types";
import type { PasteCanvasNodes } from "./use-canvas-clipboard";
import type { GroupCanvasActions } from "./use-canvas-groups";
import type { CanvasKeyboardScope } from "./use-canvas-keyboard-scope";

export type FlowchartCanvasProps = {
  readonly diagram: FlowchartDiagram;
  /**
   * false にすると、ノードを動かすことだけができる。ツールバー、名前と線の編集、線をつなぐ操作、
   * グループの操作の欄、Delete キーでの削除を出さない。省略すると true（sagyoba のアプリ）。
   */
  readonly editable?: boolean;
  /** キー操作に反応する範囲。省略すると "window"（sagyoba のアプリ）。 */
  readonly keyboardScope?: CanvasKeyboardScope;
  readonly groupActions: GroupCanvasActions;
  readonly selectedElement: SelectedElement | undefined;
  readonly selectedGroupId: string | undefined;
  readonly onBeginNodeMove: () => void;
  /** 線を曲げたとき。undefined は自動の形に戻す。省略すると、曲げるつまみを出さない。 */
  readonly onChangeEdgeBend?: (edgeId: string, bend: FlowchartEdgeBend | undefined) => void;
  readonly onChangeEdgeLabel: (edgeId: string, label: string) => void;
  readonly onChangeNodeLabel: (nodeId: string, label: string) => void;
  readonly onClearSelection: () => void;
  readonly onCommitNodePositions: (updates: readonly NodePositionUpdate[]) => void;
  readonly onConnectElements: (from: FlowchartEdgeEndpoint, to: FlowchartEdgeEndpoint) => void;
  readonly onCreateNode: (position?: FlowchartPosition) => void;
  readonly onAutoLayout?: () => Promise<FlowchartDiagram | undefined>;
  readonly onPasteNodes?: PasteCanvasNodes;
  readonly onRemoveEdge: (edgeId: string) => void;
  /** Delete キーで、選んだノードと矢印をまとめて削除する。 */
  readonly onRemoveElements: (input: RemoveCanvasElementsInput) => void;
  readonly onSelectElement: (element: SelectedElement) => void;
  /** 選んでいるノード（範囲選択を含む）が変わったとき。 */
  readonly onSelectNodes?: (nodeIds: readonly string[]) => void;
};
