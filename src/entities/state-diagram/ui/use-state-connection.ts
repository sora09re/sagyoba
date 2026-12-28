import type { Connection, FinalConnectionState, IsValidConnection } from "@xyflow/react";
import { useState } from "react";
import {
  canConnectStates,
  stateTransitionProblemMessage,
  toStateTransitionScope,
} from "../model/state-diagram-scope";
import { containsStatePoint, toStateBoundsMap } from "../model/state-diagram-geometry";
import type { StateDiagramModel } from "../model/types";
import type { TextDiagramPosition } from "../../../shared/lib/geometry";
import { toEventPoint } from "../../../shared/ui/canvas";
import type { StateTransitionEdge } from "./state-canvas-types";

type UseStateConnectionInput = {
  readonly model: StateDiagramModel;
  readonly onConnect: (fromStateId: string, toStateId: string) => void;
  readonly showNotice: (message: string) => void;
  readonly toFlowPosition: (point: TextDiagramPosition) => TextDiagramPosition | undefined;
};

/**
 * 状態から線を引いて遷移を作る。Mermaid に書けない相手は、引いている途中に薄く表示し、
 * 離したら理由を案内してつながない。つなぐ点でなく状態の上で離しても、つなげる相手ならつなぐ。
 */
export function useStateConnection({
  model,
  onConnect,
  showNotice,
  toFlowPosition,
}: UseStateConnectionInput) {
  const [fromStateId, setFromStateId] = useState<string | undefined>();

  return {
    handleConnect: (connection: Connection) => {
      onConnect(connection.source, connection.target);
    },
    handleConnectEnd: (event: MouseEvent | TouchEvent, state: FinalConnectionState) => {
      setFromStateId(undefined);
      if (state.isValid === true || state.fromNode === null) return;
      const point = toEventPoint(event);
      const flowPoint = point === undefined ? undefined : toFlowPosition(point);
      const targetId = flowPoint === undefined ? undefined : findStateAt(model, flowPoint);
      const sourceId = state.fromNode.id;
      if (targetId === undefined || targetId === sourceId) return;
      const scope = toStateTransitionScope(model, sourceId, targetId);
      if (scope.ok) onConnect(sourceId, targetId);
      else showNotice(stateTransitionProblemMessage[scope.problem]);
    },
    handleConnectStart: (_: unknown, params: { readonly nodeId: string | null }) => {
      setFromStateId(params.nodeId ?? undefined);
    },
    isConnecting: fromStateId !== undefined,
    isUnconnectable: (stateId: string) =>
      fromStateId !== undefined &&
      stateId !== fromStateId &&
      !canConnectStates(model, fromStateId, stateId),
    isValidConnection: ((connection) =>
      canConnectStates(
        model,
        connection.source,
        connection.target,
      )) satisfies IsValidConnection<StateTransitionEdge>,
  };
}

/** 点を含む状態のうち、最も内側（小さい）ものを返す。複合状態の枠より中の状態を優先する。 */
function findStateAt(model: StateDiagramModel, point: TextDiagramPosition): string | undefined {
  const boundsById = toStateBoundsMap(model);
  return model.states
    .flatMap((state) => {
      const bounds = boundsById.get(state.id);
      return bounds !== undefined && containsStatePoint(bounds, point)
        ? [{ area: bounds.width * bounds.height, id: state.id }]
        : [];
    })
    .toSorted((left, right) => left.area - right.area)[0]?.id;
}
