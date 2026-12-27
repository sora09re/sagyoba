import { applyBendComments } from "./bend-comments";
import { layoutFlowchart } from "./flowchart-layout";
import { readLayoutComments, writeLayoutComments } from "../../../shared/lib/diagram-file-format";
import type { FlowchartDiagram, FlowchartPosition } from "./types";
import { byOrder } from "../../../shared/lib/ordered-items";

/** Mermaid のコードから、ノードの位置の行（`%% layout <ID> <x> <y>`）を読む。 */
export function readFlowchartLayoutComments(code: string): ReadonlyMap<string, FlowchartPosition> {
  return readLayoutComments(code);
}

/**
 * 読み込んだ図を並べる。位置の行（`%% layout <ID> <x> <y>`）がある箱はその位置に置き、
 * ない箱は自動配置（全体を並べた位置）に置く。位置の行がなければ、今までどおり全体を自動で並べる。
 * 曲げ方の行（`%% bend …`）がある線は、その形にする。
 */
export function layoutImportedFlowchart(diagram: FlowchartDiagram, code: string): FlowchartDiagram {
  const placed = applyFlowchartNodePositions(layoutFlowchart(diagram), readLayoutComments(code));

  return { ...placed, edges: applyBendComments(placed.edges, code) };
}

/** 位置が分かっているノードだけ、その位置に置く。ほかのノードは今の位置のまま。 */
export function applyFlowchartNodePositions(
  diagram: FlowchartDiagram,
  positions: ReadonlyMap<string, FlowchartPosition>,
): FlowchartDiagram {
  if (positions.size === 0) return diagram;

  return {
    ...diagram,
    nodes: diagram.nodes.map((node) => {
      const position = positions.get(node.id);
      return position === undefined ? node : { ...node, position };
    }),
  };
}

/** Mermaid のコードの位置の行を、図のノードの今の位置で書き直す。ほかの行はそのまま残す。 */
export function writeFlowchartLayoutComments(code: string, diagram: FlowchartDiagram): string {
  return writeLayoutComments(
    code,
    diagram.nodes.toSorted(byOrder).map((node) => ({ id: node.id, position: node.position })),
  );
}
