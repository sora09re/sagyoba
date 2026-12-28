import { Handle, Position } from "@xyflow/react";

/** 遷移をつなぐ点。どの辺からでも引けるよう、4辺に置く。線の向きは図から決め直す。 */
const stateHandleSides = [
  { id: "top", position: Position.Top },
  { id: "right", position: Position.Right },
  { id: "bottom", position: Position.Bottom },
  { id: "left", position: Position.Left },
] as const;

export function StateHandles({ className }: { readonly className: string }) {
  return (
    <>
      {stateHandleSides.map((side) => (
        <Handle
          key={side.id}
          className={`state-handle ${className}`}
          id={side.id}
          position={side.position}
          type="source"
        />
      ))}
    </>
  );
}
