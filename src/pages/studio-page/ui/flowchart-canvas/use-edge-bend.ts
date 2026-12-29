import { useReactFlow } from "@xyflow/react";
import { use, useRef, useState, type PointerEvent } from "react";
import type { FlowchartEdgeBend } from "../../../../entities/flowchart";
import { FlowCanvasEditableContext } from "./flow-canvas-editable-context";
import { toBentRoute, toEdgeBend } from "./flow-edge-bend";
import type { FlowPoint } from "./flow-node-geometry";
import { useEdgeEndBoxes, useFloatingEdgeRoute } from "../canvas-common/use-floating-edge-route";

type ChangeBend = (edgeId: string, bend: FlowchartEdgeBend | undefined) => void;

type UseEdgeBendInput = {
  readonly bend: FlowchartEdgeBend | undefined;
  readonly edgeId: string;
  readonly isSelected: boolean;
  /** 曲げたとき。undefined は自動の形に戻す。なければ曲げられない。 */
  readonly onChange: ChangeBend | undefined;
  readonly parallelOffset: number;
  readonly source: string;
  readonly target: string;
};

type DragInput = {
  readonly bend: FlowchartEdgeBend | undefined;
  readonly boxes: ReturnType<typeof useEdgeEndBoxes>;
  readonly onChange: (bend: FlowchartEdgeBend | undefined) => void;
};

/** 動かしている途中の形。base は、動かし始めたときの保存済みの形。 */
type Draft = { readonly base: FlowchartEdgeBend | undefined; readonly bend: FlowchartEdgeBend };
/** grab は、つまんだ所からつまみの中心までのずれ。 */
type Drag = { readonly grab: FlowPoint; readonly isMoving: boolean; readonly pressed: FlowPoint };

/** 押しただけで曲がらないように、これだけ動かすまでは曲げない（画面の px）。 */
const dragThreshold = 3;
const noBend = undefined;

/** 線の道筋と、それを曲げるつまみの操作。 */
export function useEdgeBend(input: UseEdgeBendInput) {
  const { edgeId, isSelected, onChange, source, target } = input;
  const automaticRoute = useFloatingEdgeRoute(source, target, input.parallelOffset);
  const boxes = useEdgeEndBoxes(source, target);
  const isEditing = use(FlowCanvasEditableContext) && isSelected;
  const drag = useBendDrag({
    bend: input.bend,
    boxes,
    onChange: (bend) => onChange?.(edgeId, bend),
  });
  const bentRoute =
    boxes === undefined || drag.bend === undefined
      ? undefined
      : toBentRoute(boxes.source, boxes.target, drag.bend);
  const route = bentRoute ?? automaticRoute;

  return {
    handleProps: drag.toHandleProps(route?.labelPoint),
    // 自分自身への線は、両端が同じ箱で曲げる向きが決まらないので、曲げられない。
    isBendable: isEditing && source !== target && onChange !== undefined,
    isEditing,
    route,
  };
}

/** つまみのドラッグ。離すまでは途中の形を見せるだけで、図は変えない。 */
function useBendDrag({ bend, boxes, onChange }: DragInput) {
  const { screenToFlowPosition } = useReactFlow();
  const dragRef = useRef<Drag>(undefined);
  const [draft, setDraft] = useState<Draft>();

  // 保存した形が画面に届いたら、途中の形は捨てる。残すと、元に戻したときにまた出てしまう。
  if (draft !== undefined && draft.base !== bend) setDraft(undefined);

  const move = (drag: Drag, pointer: FlowPoint) => {
    const point = screenToFlowPosition(pointer, { snapToGrid: false });
    const middle = { x: point.x + drag.grab.x, y: point.y + drag.grab.y };
    const next = boxes && toEdgeBend(boxes.source, boxes.target, middle);
    dragRef.current = { ...drag, isMoving: true };
    if (next !== undefined) setDraft({ base: bend, bend: next });
  };

  return {
    bend: draft?.bend ?? bend,
    toHandleProps: (handlePoint: FlowPoint | undefined) => ({
      onDoubleClick: () => {
        setDraft(undefined);
        if (bend !== undefined) onChange(noBend);
      },
      onPointerCancel: () => {
        dragRef.current = undefined;
        setDraft(undefined);
      },
      onPointerDown: (event: PointerEvent<HTMLElement>) => {
        event.stopPropagation();
        if (event.button !== 0 || !event.isPrimary || handlePoint === undefined) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        const pressed = { x: event.clientX, y: event.clientY };
        const point = screenToFlowPosition(pressed, { snapToGrid: false });
        const grab = { x: handlePoint.x - point.x, y: handlePoint.y - point.y };
        dragRef.current = { grab, isMoving: false, pressed };
      },
      onPointerMove: ({ clientX: x, clientY: y }: PointerEvent<HTMLElement>) => {
        const drag = dragRef.current;
        if (drag === undefined) return;
        const distance = Math.hypot(x - drag.pressed.x, y - drag.pressed.y);
        if (drag.isMoving || distance >= dragThreshold) move(drag, { x, y });
      },
      onPointerUp: () => {
        const isMoved = dragRef.current?.isMoving === true;
        dragRef.current = undefined;
        if (isMoved && draft !== undefined) onChange(draft.bend);
      },
    }),
  };
}
