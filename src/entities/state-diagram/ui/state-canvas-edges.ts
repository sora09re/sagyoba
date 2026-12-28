import { MarkerType } from "@xyflow/react";
import { byOrder } from "../../../shared/lib/ordered-items";
import { toStateAncestorIds } from "../model/state-diagram-scope";
import { toStateBoundsMap, type StateBounds } from "../model/state-diagram-geometry";
import type { StateDiagramModel, StateDiagramTransition } from "../model/types";
import type {
  StateCanvasElement,
  StateCanvasSelection,
  StateTransitionEdge,
} from "./state-canvas-types";
import { toTransitionRoutes, type TransitionRoute } from "./state-transition-routes";

/** 遷移の線は、複合状態の枠より手前、状態のノードより奥に描く。 */
const edgeZIndex = 50;

/**
 * 保存される図の遷移から、キャンバスに出す線を作る。道筋は state-transition-routes で決める。
 * boundsById には、ドラッグ中の位置を当てはめた枠を渡す（動かしている間も向きが追いつくように）。
 */
function toStateCanvasEdges({
  boundsById,
  model,
  onSelect,
  selection,
}: {
  readonly boundsById: ReadonlyMap<string, StateBounds>;
  readonly model: StateDiagramModel;
  readonly onSelect: (transitionId: string) => void;
  readonly selection: StateCanvasSelection;
}): StateTransitionEdge[] {
  const transitions = model.transitions.toSorted(byOrder);
  const routes = toTransitionRoutes({
    ancestorIdsById: new Map(
      model.states.map((state) => [state.id, toStateAncestorIds(model, state.id)]),
    ),
    boundsById,
    transitions: transitions.map((transition) => ({
      ...transition,
      text: toTransitionText(transition),
    })),
  });
  return transitions.flatMap((transition) => {
    const route = routes.get(transition.id);
    if (route === undefined) return [];
    const selected = selection?.type === "transition" && selection.id === transition.id;
    return [toEdge({ onSelect, route, selected, transition })];
  });
}

function toEdge({
  onSelect,
  route,
  selected,
  transition,
}: {
  readonly onSelect: (transitionId: string) => void;
  readonly route: TransitionRoute;
  readonly selected: boolean;
  readonly transition: StateDiagramTransition;
}): StateTransitionEdge {
  const color = selected ? "var(--app-accent)" : "var(--app-text)";
  return {
    data: {
      labelX: route.label.x,
      labelY: route.label.y,
      onSelect,
      path: route.path,
      text: toTransitionText(transition),
    },
    id: transition.id,
    markerEnd: { color, height: 16, type: MarkerType.ArrowClosed, width: 16 },
    selected,
    source: transition.fromStateId,
    // 道筋は図の位置から決めるため、つなぐ点は描画のためだけに指定する。
    sourceHandle: "right",
    style: { stroke: color, strokeWidth: selected ? 2.6 : 1.6 },
    target: transition.toStateId,
    targetHandle: "left",
    type: "state-transition",
    zIndex: selected ? edgeZIndex + 1 : edgeZIndex,
  };
}

/** ドラッグ中の位置を当てはめた枠で、線をつなぐ辺を選ぶ（動かしている間も向きが追いつくように）。 */
export function toDraggedStateCanvasEdges({
  layoutModel,
  model,
  nodes,
  onSelect,
  selection,
}: {
  readonly layoutModel: StateDiagramModel;
  readonly model: StateDiagramModel;
  readonly nodes: readonly StateCanvasElement[];
  readonly onSelect: (transitionId: string) => void;
  readonly selection: StateCanvasSelection;
}): StateTransitionEdge[] {
  const positions = new Map(
    nodes.flatMap((node) =>
      node.type === "state-node" ? [[node.id, node.position] as const] : [],
    ),
  );
  const draggedModel: StateDiagramModel = {
    ...layoutModel,
    states: layoutModel.states.map((state) => {
      const position = positions.get(state.id);
      return position === undefined ? state : { ...state, position };
    }),
  };
  return toStateCanvasEdges({
    boundsById: toStateBoundsMap(draggedModel),
    model,
    onSelect,
    selection,
  });
}

/** 「イベント [ガード] / アクション」の形で、遷移のラベルを作る。 */
function toTransitionText(
  transition: Pick<StateDiagramTransition, "action" | "guard" | "label">,
): string {
  const guard =
    transition.guard === undefined || transition.guard === "" ? "" : ` [${transition.guard}]`;
  const action =
    transition.action === undefined || transition.action === "" ? "" : ` / ${transition.action}`;
  return `${transition.label ?? ""}${guard}${action}`.trim();
}
