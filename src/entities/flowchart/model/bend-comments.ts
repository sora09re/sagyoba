import { toMermaidId } from "./flowchart-mermaid";
import { replaceCommentLines } from "./layout-comments";
import type { FlowchartEdge, FlowchartEdgeBend } from "./types";

/**
 * 手で曲げた線の形を書くコメント行。例: `%% bend web api 1 0.5 -0.2`
 * （接続元の ID、接続先の ID、同じ向きの同じ2つを結ぶ線の何本目か、along、across）。
 * Mermaid は `%%` の行を読み飛ばすので、曲げた線があっても普通の Mermaid として描ける。
 */
const bendCommentPattern =
  /^\s*%%\s*bend\s+(\S+)\s+(\S+)\s+(\d+)\s+(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)\s*$/u;

/** コードの曲げ方の行を、線に付ける。行のない線は、自動の形にする。 */
export function applyBendComments(
  edges: readonly FlowchartEdge[],
  code: string,
): readonly FlowchartEdge[] {
  const bends = new Map<string, FlowchartEdgeBend>();
  for (const line of code.split(/\r?\n/u)) {
    const match = bendCommentPattern.exec(line);
    if (match !== null) {
      const [, from, to, count, along, across] = match;
      bends.set(`${toMermaidId(from)} ${toMermaidId(to)} ${Number(count)}`, {
        across: Number(across),
        along: Number(along),
      });
    }
  }
  if (bends.size === 0) return edges;
  const keys = toEdgeKeys(edges);

  return edges.map((edge) => {
    const bend = bends.get(keys.get(edge.id) ?? "");
    return bend === undefined ? edge : { ...edge, bend };
  });
}

/** コードの曲げ方の行を、今の線の形で書き直す。ほかの行はそのまま残す。 */
export function writeBendComments(code: string, edges: readonly FlowchartEdge[]): string {
  return replaceCommentLines(code, bendCommentPattern, toBendLines(edges));
}

export function toBendLines(edges: readonly FlowchartEdge[]): readonly string[] {
  const keys = toEdgeKeys(edges);

  return edges
    .toSorted((left, right) => left.order - right.order)
    .flatMap(({ bend, id }) =>
      bend === undefined ? [] : [`  %% bend ${keys.get(id) ?? ""} ${bend.along} ${bend.across}`],
    );
}

/** 線の ID はファイルに残らないので、両端の ID と、その中で何本目かで線を指す。 */
function toEdgeKeys(edges: readonly FlowchartEdge[]): ReadonlyMap<string, string> {
  const counts = new Map<string, number>();

  return new Map(
    edges
      .toSorted((left, right) => left.order - right.order)
      .map((edge) => {
        const ends = `${toMermaidId(edge.from.id)} ${toMermaidId(edge.to.id)}`;
        const count = (counts.get(ends) ?? 0) + 1;
        counts.set(ends, count);
        return [edge.id, `${ends} ${count}`] as const;
      }),
  );
}
