import { Handle, Position } from "@xyflow/react";

/** 線をつなぐ点。どの辺からでも引けるよう、4辺に置く。線の向きは箱の位置から決め直す。 */
const handleSides = [
  { id: "top", position: Position.Top },
  { id: "right", position: Position.Right },
  { id: "bottom", position: Position.Bottom },
  { id: "left", position: Position.Left },
] as const;

/**
 * クラスの箱と付箋の、つなぐ点。
 * React Flow は、つなぐ点のないノードには線を描かないので、動かすだけの図でも（見えない）点を置く。
 */
export function ClassHandles({ editable }: { readonly editable: boolean }) {
  return handleSides.map((side) => (
    <Handle
      key={side.id}
      className={editable ? "class-handle" : "class-handle is-hidden"}
      id={side.id}
      isConnectable={editable}
      position={side.position}
      type="source"
    />
  ));
}
