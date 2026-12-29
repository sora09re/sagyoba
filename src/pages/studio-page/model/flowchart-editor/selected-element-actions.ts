import { byOrder } from "../../../../shared/lib/diagram-core";
import {
  type FlowchartDiagram,
  type FlowchartEdgeEndpoint,
  type FlowchartPosition,
  type SelectedElement,
} from "../../../../entities/flowchart";

type SelectionActionInput = {
  readonly addNode: (position?: FlowchartPosition) => Promise<FlowchartDiagram | undefined>;
  readonly connectElements: (
    from: FlowchartEdgeEndpoint,
    to: FlowchartEdgeEndpoint,
  ) => Promise<FlowchartDiagram | undefined>;
  readonly onSelectElement: (element?: SelectedElement) => void;
  readonly removeEdge: (edgeId: string) => Promise<FlowchartDiagram | undefined>;
  readonly removeElements: (input: {
    readonly edgeIds: readonly string[];
    readonly nodeIds: readonly string[];
  }) => Promise<FlowchartDiagram | undefined>;
  readonly removeNode: (nodeId: string) => Promise<FlowchartDiagram | undefined>;
  readonly selectedElement: SelectedElement | undefined;
};

/** フローチャートの編集と、選んでいるものの変更をまとめる。 */
export function toSelectedElementActions({
  addNode,
  connectElements,
  onSelectElement,
  removeEdge,
  removeElements,
  removeNode,
  selectedElement,
}: SelectionActionInput) {
  const clearElement = () => {
    onSelectElement();
  };

  return {
    clearSelection: () => {
      clearElement();
    },
    connectElementsAndSelectEdge: (from: FlowchartEdgeEndpoint, to: FlowchartEdgeEndpoint) => {
      void connectElements(from, to).then((diagram) => {
        selectNewestEdge(diagram, onSelectElement);
      });
    },
    createNodeAndSelect: (position?: FlowchartPosition) => {
      void addNode(position).then((diagram) => {
        selectNewestNode(diagram, onSelectElement);
      });
    },
    removeEdgeAndClearSelection: (edgeId: string) => {
      clearElement();
      void removeEdge(edgeId);
    },
    removeNodeAndClearSelection: (nodeId: string) => {
      clearElement();
      void removeNode(nodeId);
    },
    removeElementsAndClearSelection: (input: {
      readonly edgeIds: readonly string[];
      readonly nodeIds: readonly string[];
    }) => {
      clearElement();
      void removeElements(input);
    },
    selectedElement,
    setSelectedElement: onSelectElement,
  };
}

function selectNewestNode(
  diagram: FlowchartDiagram | undefined,
  setSelectedElement: (element: SelectedElement) => void,
): void {
  const node = diagram?.nodes.toSorted(byOrder).at(-1);

  if (node !== undefined) {
    setSelectedElement({ id: node.id, type: "node" });
  }
}

function selectNewestEdge(
  diagram: FlowchartDiagram | undefined,
  setSelectedElement: (element: SelectedElement) => void,
): void {
  const edge = diagram?.edges.toSorted(byOrder).at(-1);

  if (edge !== undefined) {
    setSelectedElement({ id: edge.id, type: "edge" });
  }
}
