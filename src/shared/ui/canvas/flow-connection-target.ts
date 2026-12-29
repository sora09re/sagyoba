import type { DiagramPoint } from "../../lib/diagram-core";

/** React Flow のノードのうち、つなぐ相手を探すのに使う所。 */
type CanvasBox = {
  readonly id: string;
  readonly measured?: { readonly height?: number; readonly width?: number };
  readonly position: DiagramPoint;
  readonly type?: string;
};

/**
 * 線を引いて離した所にある、つなぐ相手。つなぐ点でなく、箱の上やグループの枠の中で離してもつなぐために使う。
 * 箱の上ならその箱（重なっていれば上に見えているほう）、空いた所なら一番内側のグループを選ぶ。
 * 引き始めたものと、それを含むグループ、その中にあるものは選ばない（枠とその中身を結ぶ線は Mermaid で描けない）。
 */
export function findConnectionTarget(
  nodes: Iterable<CanvasBox>,
  point: DiagramPoint,
  from: CanvasBox,
): string | undefined {
  const candidates = [...nodes].filter(
    (node) => node.id !== from.id && containsPoint(node, point) && !containsBox(from, node),
  );
  const node = candidates.findLast(({ type }) => type === "flow-node");
  if (node !== undefined) return node.id;

  return candidates
    .filter((group) => group.type === "flow-group-anchor" && !containsBox(group, from))
    .toSorted((left, right) => toArea(left) - toArea(right))[0]?.id;
}

function toArea({ measured }: CanvasBox): number {
  return (measured?.width ?? 0) * (measured?.height ?? 0);
}

export function containsPoint({ measured, position }: CanvasBox, { x, y }: DiagramPoint): boolean {
  return (
    x >= position.x &&
    x <= position.x + (measured?.width ?? 0) &&
    y >= position.y &&
    y <= position.y + (measured?.height ?? 0)
  );
}

function containsBox(outer: CanvasBox, { measured, position }: CanvasBox): boolean {
  const end = {
    x: position.x + (measured?.width ?? 0),
    y: position.y + (measured?.height ?? 0),
  };

  return containsPoint(outer, position) && containsPoint(outer, end);
}
