import { useRef, useState } from "react";
import {
  commitStatePositions,
  toStateBoundsMap,
  type StateBounds,
  type StateDiagram,
  type StateDiagramModel,
} from "../../../../entities/state-diagram";
import type { StateDiagramEdit } from "../../model/flowchart-editor/use-text-diagram-history";
import type { StateCanvasElement } from "./state-canvas-types";
import { toHintMessage, toStateDrop, toStateDropHint, type StateDropHint } from "./state-drop";

type Point = { readonly x: number; readonly y: number };

export type StateDropHintState = {
  readonly hint: StateDropHint;
  /** 画面上のカーソルの位置。 */
  readonly pointer: Point;
};

type DragState = {
  readonly hint: StateDropHintState | undefined;
  readonly positions: ReadonlyMap<string, Point>;
  readonly targetStateId: string | undefined;
};

type LastDrag = {
  readonly node: StateCanvasElement;
  readonly nodes: readonly StateCanvasElement[];
  readonly pointer: Point | undefined;
};

const noLastDrag: LastDrag | undefined = undefined;

const idleDragState: DragState = {
  hint: undefined,
  positions: new Map(),
  targetStateId: undefined,
};

type UseStateDropInput = {
  readonly diagram: StateDiagram;
  readonly model: StateDiagramModel;
  readonly onEdit: (edit: StateDiagramEdit) => void;
  /** 離しても図が変わらず、元の位置に戻したとき。所属を変えられなかったときは理由の文を渡す。 */
  readonly onRefused: (message: string | undefined) => void;
};

/**
 * 状態をドラッグして複合状態に出し入れする。離した場所で入る複合状態が決まる。
 * 複合状態の中の状態は、遠くへ動かしても外れず、枠がノードを追って広がる。
 */
export function useStateDrop({ diagram, model, onEdit, onRefused }: UseStateDropInput) {
  // ドラッグ中は動かす前の枠の大きさで判定する。
  const boundsRef = useRef<ReadonlyMap<string, StateBounds>>(new Map());
  const lastDragRef = useRef<LastDrag | undefined>(noLastDrag);
  const [dragState, setDragState] = useState<DragState>(idleDragState);
  const toDrop = (drag: LastDrag) =>
    toStateDrop({
      boundsById: boundsRef.current,
      draggedStateIds: toDraggedStateIds(drag),
      model,
      point: toNodeCenter(drag.node),
    });

  const start = () => {
    boundsRef.current = toStateBoundsMap(model);
  };
  const move = (event: unknown, node: StateCanvasElement, nodes: readonly StateCanvasElement[]) => {
    const drag = { node, nodes, pointer: toPointer(event) ?? lastDragRef.current?.pointer };
    lastDragRef.current = drag;
    const drop = toDrop(drag);
    const hint = toStateDropHint(model, drop);
    setDragState({
      hint:
        hint === undefined || drag.pointer === undefined
          ? undefined
          : { hint, pointer: drag.pointer },
      positions: toPositions(drag),
      targetStateId: drop.targetStateId,
    });
  };
  const stop = (
    _event: unknown,
    node: StateCanvasElement,
    nodes: readonly StateCanvasElement[],
  ) => {
    const drag: LastDrag = { node, nodes, pointer: undefined };
    const drop = toDrop(drag);
    const commit = (current: StateDiagram) =>
      commitStatePositions(current, {
        nextParentByStateId: drop.nextParentByStateId,
        updates: toPositionUpdates(drag),
      });
    if (commit(diagram) === diagram) onRefused(toRefusalMessage(toStateDropHint(model, drop)));
    else onEdit(commit);
    boundsRef.current = new Map();
    lastDragRef.current = undefined;
    setDragState(idleDragState);
  };

  return {
    dropHint: dragState.hint,
    dropTargetStateId: dragState.targetStateId,
    handleNodeDrag: move,
    handleNodeDragStart: start,
    handleNodeDragStop: stop,
    handleSelectionDrag: (event: unknown, nodes: readonly StateCanvasElement[]) => {
      if (nodes[0] !== undefined) move(event, nodes[0], nodes);
    },
    handleSelectionDragStart: start,
    handleSelectionDragStop: (event: unknown, nodes: readonly StateCanvasElement[]) => {
      if (nodes[0] !== undefined) stop(event, nodes[0], nodes);
    },
    /** ドラッグ中は、枠がノードを追って広がるよう、動かしている位置を当てはめた図。 */
    layoutModel: toPreviewModel(model, dragState.positions),
  };
}

function toRefusalMessage(hint: StateDropHint | undefined): string | undefined {
  return hint?.kind === "blocked" ? toHintMessage(hint) : undefined;
}

function toDraggedStateIds(drag: LastDrag): string[] {
  return [
    ...new Set(
      [drag.node, ...drag.nodes].flatMap((item) => (item.type === "state-node" ? [item.id] : [])),
    ),
  ];
}

function toPositions(drag: LastDrag): ReadonlyMap<string, Point> {
  return new Map(
    [drag.node, ...drag.nodes].flatMap((item) =>
      item.type === "state-node" ? [[item.id, item.position] as const] : [],
    ),
  );
}

function toPositionUpdates(drag: LastDrag) {
  return [...toPositions(drag)].map(([stateId, position]) => ({
    stateId,
    x: position.x,
    y: position.y,
  }));
}

function toNodeCenter(node: StateCanvasElement): Point {
  return {
    x: node.position.x + (node.width ?? 0) / 2,
    y: node.position.y + (node.height ?? 0) / 2,
  };
}

function toPreviewModel(
  model: StateDiagramModel,
  positions: ReadonlyMap<string, Point>,
): StateDiagramModel {
  if (positions.size === 0) return model;
  return {
    ...model,
    states: model.states.map((state) => {
      const position = positions.get(state.id);
      return position === undefined ? state : { ...state, position };
    }),
  };
}

function toPointer(event: unknown): Point | undefined {
  if (event instanceof MouseEvent) return { x: event.clientX, y: event.clientY };
  if (typeof TouchEvent !== "undefined" && event instanceof TouchEvent) {
    const touch = event.touches[0] ?? event.changedTouches[0];
    return touch === undefined ? undefined : { x: touch.clientX, y: touch.clientY };
  }
  return undefined;
}
