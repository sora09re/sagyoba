import type { ReactFlowInstance } from "@xyflow/react";
import { useState, type RefObject } from "react";
import {
  addStateDiagramState,
  addStateDiagramTransition,
  removeStateDiagramElements,
} from "../model/state-diagram-editing";
import { changeCompositeDirection, ungroupCompositeState } from "../model/state-diagram-composite";
import {
  containsStatePoint,
  toStateBoundsMap,
  toStateNodeSize,
} from "../model/state-diagram-geometry";
import { layoutStateDiagram } from "../model/state-diagram-layout";
import type { StateDiagram } from "../model/types";
import type { TextDiagramPosition } from "../../../shared/lib/geometry";
import {
  toElementCenter,
  usePaneDoubleClick,
  fitCanvas,
  findCreatedId,
  useAutoLayout,
} from "../../../shared/ui/canvas";
import type {
  StateCanvasElement,
  StateDiagramCanvasProps,
  StateTransitionEdge,
} from "./state-canvas-types";
import type { CompositeToolbarActions } from "./state-composite-toolbar";

type Instance = ReactFlowInstance<StateCanvasElement, StateTransitionEdge>;

/** 状態・遷移の追加、自動整列、複合状態のツールバーなど、キャンバスのボタンから行う編集。 */
export function useStateCanvasCommands(
  props: StateDiagramCanvasProps,
  canvasRef: RefObject<HTMLElement | null>,
) {
  const { onEdit } = props;
  const [instance, setInstance] = useState<Instance | undefined>();
  const autoLayout = useAutoLayout(
    () => onEdit(layoutStateDiagram),
    () => {
      fitCanvas(instance);
    },
  );
  const toFlowPosition = (point: TextDiagramPosition) => instance?.screenToFlowPosition(point);
  const selectCreated = (next: StateDiagram | undefined, kind: "state" | "transition") => {
    const items = kind === "state" ? "states" : "transitions";
    const created = findCreatedId(props.diagram.stateModel[items], next?.stateModel[items]);
    if (created !== undefined) props.onSelect({ id: created, type: kind });
  };
  const addStateAt = (point: TextDiagramPosition | undefined) => {
    void onEdit((current) => addStateAtPoint(current, point)).then((next) => {
      selectCreated(next, "state");
    });
  };
  const handlePaneClick = usePaneDoubleClick((point) => {
    addStateAt(toFlowPosition(point));
  }, props.onClearSelection);

  return {
    addStateAtCenter: () => {
      addStateAt(toFlowPosition(toElementCenter(canvasRef.current)));
    },
    addTransition: () => {
      const fromStateId = props.selection?.type === "state" ? props.selection.id : undefined;
      void onEdit((current) => addStateDiagramTransition(current, { fromStateId })).then((next) => {
        selectCreated(next, "transition");
      });
    },
    autoLayout,
    compositeToolbarActions: toCompositeToolbarActions(props),
    connectStates: (fromStateId: string, toStateId: string) => {
      void onEdit((current) => addStateDiagramTransition(current, { fromStateId, toStateId })).then(
        (next) => {
          selectCreated(next, "transition");
        },
      );
    },
    handlePaneClick,
    setInstance,
    toFlowPosition,
  };
}

/** 点の場所に状態を追加する。点が複合状態の枠の中なら、最も内側の複合状態の中に追加する。 */
function addStateAtPoint(diagram: StateDiagram, point: TextDiagramPosition | undefined) {
  if (point === undefined) return addStateDiagramState(diagram);
  const model = diagram.stateModel;
  const boundsById = toStateBoundsMap(model);
  const parent = model.states
    .filter((state) => state.kind === "composite")
    .flatMap((state) => {
      const bounds = boundsById.get(state.id);
      return bounds !== undefined && containsStatePoint(bounds, point)
        ? [{ area: bounds.width * bounds.height, state }]
        : [];
    })
    .toSorted((left, right) => left.area - right.area)[0]?.state;
  const size = toStateNodeSize({ kind: "state", label: "State 00" });
  return addStateDiagramState(diagram, {
    parentStateId: parent?.id,
    position: { x: Math.round(point.x - size.width / 2), y: Math.round(point.y - size.height / 2) },
  });
}

function toCompositeToolbarActions({
  onClearSelection,
  onEdit,
}: StateDiagramCanvasProps): CompositeToolbarActions {
  return {
    onChangeDirection: (stateId, direction) => {
      void onEdit((current) => changeCompositeDirection(current, { direction, stateId }));
    },
    onDelete: (stateId) => {
      onClearSelection();
      void onEdit((current) =>
        removeStateDiagramElements(current, { stateIds: [stateId], transitionIds: [] }),
      );
    },
    onUngroup: (stateId) => {
      onClearSelection();
      void onEdit((current) => ungroupCompositeState(current, { stateId }));
    },
  };
}
