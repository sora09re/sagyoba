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
import type { CanvasKeyboardScope } from "../../../../shared/ui/canvas";

export type FlowchartCanvasProps = {
  readonly diagram: FlowchartDiagram;
  readonly editable?: boolean;
  readonly keyboardScope?: CanvasKeyboardScope;
  readonly groupActions: GroupCanvasActions;
  readonly selectedElement: SelectedElement | undefined;
  readonly selectedGroupId: string | undefined;
  readonly onBeginNodeMove: () => void;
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
  readonly onRemoveElements: (input: RemoveCanvasElementsInput) => void;
  readonly onSelectElement: (element: SelectedElement) => void;
  readonly onSelectNodes?: (nodeIds: readonly string[]) => void;
};
