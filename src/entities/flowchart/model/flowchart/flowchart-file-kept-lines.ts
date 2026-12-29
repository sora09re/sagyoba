import { toMermaidElementIds, toMermaidId } from "./flowchart-mermaid";
import { isC4Mode } from "./flowchart-node-kinds";
import { removeNodeColorStyle } from "./flowchart-node-colors";
import type { FlowchartDiagram, FlowchartEdge } from "../studio-file/types";
import { byOrder } from "../../../../shared/lib/diagram-core";
export const commentPattern = /^\s*%%(?!\{)(?!\s*layout\s)(?!\s*sagyoba-mode:)/u;
export const classDefPattern = /^\s*classDef\s/u;
const classIdsPattern = /^(\s*class\s+)(\S+)(\s+.*)$/u;
const styleTargetsPattern = /^(\s*style\s+)(\S+)(\s+.*)$/u;
const stylePattern = /^(\s*style\s+\S+\s+)(.*)$/u;
const clickPattern = /^(\s*click\s+)(\S+)(\s+.*)$/u;
const defaultLinkStylePattern = /^\s*linkStyle\s+default\s/u;
const linkStylePattern = /^(\s*linkStyle\s+)(\d+(?:\s*,\s*\d+)*)(\s+.*)$/u;
export const accessibilityPattern = /^[ \t]*acc(?:Title[ \t]*:.*|Descr[ \t]*(?::.*|\{[^}]*\}))/gmu;
export const quotedTextPattern = /"[^"]*"/gu;
/** `A:::name`、`A[名前]:::name`、`A@{ … }:::name` の、ID と class の名前。 */
export const inlineClassPattern =
  /([\p{L}\p{N}_]+(?:-[\p{L}\p{N}_]+)*)(?:~[^~]+~)?(?:@?[[({>]+[^\])}]*[\])}]+)?:::([\p{L}\p{N}_-]+(?:,[\p{L}\p{N}_-]+)*)/gu;

type KeptLinesInput = {
  readonly diagram: FlowchartDiagram;
  /** 前のテキストに書かれた順の線。ID は図の線とそろえておく。 */
  readonly previousEdges: readonly FlowchartEdge[];
  readonly previousText: string;
};

type LineContext = {
  readonly edgeIndexes: ReadonlyMap<number, number>;
  readonly ids: ReadonlySet<string>;
};

/** 図が持たない行のうち、前のテキストから引き継ぐもの。なくなった箱や線を指すものは除く。 */
export function toKeptLines(input: KeptLinesInput): readonly string[] {
  const { diagram, previousText } = input;
  const context: LineContext = {
    edgeIndexes: toEdgeIndexes(input),
    ids: new Set(toMermaidElementIds(diagram)),
  };
  // C4 の図の class と classDef は、書き出しが毎回作る。
  const keepers = isC4Mode(diagram.mode) ? commonKeepers : [...commonKeepers, ...classKeepers];

  return [
    ...(previousText.match(accessibilityPattern) ?? []),
    ...previousText
      .split(/\r?\n/u)
      .flatMap((line) =>
        commentPattern.test(line) ? [line] : keepers.flatMap((keep) => keep(line, context)),
      ),
  ];
}

type LineKeeper = (line: string, context: LineContext) => readonly string[];

const commonKeepers: readonly LineKeeper[] = [
  (line) => (defaultLinkStylePattern.test(line) ? [line] : []),
  (line, { edgeIndexes }) =>
    keepTargets(linkStylePattern.exec(line), (index) => edgeIndexes.get(Number(index))),
  (line, { ids }) => keepTargets(clickPattern.exec(line), (id) => toKnownId(id, ids)),
];

const classKeepers: readonly LineKeeper[] = [
  (line) => (classDefPattern.test(line) ? [line] : []),
  (line, { ids }) => keepTargets(classIdsPattern.exec(line), (id) => toKnownId(id, ids)),
  (line, { ids }) =>
    keepTargets(styleTargetsPattern.exec(removeNodeColor(line)), (id) => toKnownId(id, ids)),
  // 箱の行は書き直すので、箱に付いた class は別の行にして残す。
  (line, { ids }) =>
    [...line.replaceAll(quotedTextPattern, "").matchAll(inlineClassPattern)].flatMap(
      ([, rawId, classNames]) => {
        const id = toKnownId(rawId, ids);
        return id === undefined ? [] : [`  class ${id} ${classNames}`];
      },
    ),
];

/** 選べる色の指定は図が持つので、書き出しが毎回作る。残すのは、ほかの指定だけ。 */
function removeNodeColor(line: string): string {
  const [, target, style] = stylePattern.exec(line) ?? [];
  if (style === undefined) return line;
  const rest = removeNodeColorStyle(style);

  return rest === "" ? "" : `${target}${rest}`;
}

/** 「前、対象（,区切り）、後」に分けた行の対象を付け替える。対象が残らない行は書かない。 */
export function keepTargets(
  match: RegExpExecArray | null,
  toTarget: (target: string) => number | string | undefined,
): readonly string[] {
  if (match === null) return [];
  const [, before, targets, after] = match;
  const kept = targets
    .split(",")
    .map((target) => toTarget(target.trim()))
    .filter((target) => target !== undefined);

  return kept.length === 0 ? [] : [`${before}${kept.join(",")}${after}`];
}

/** 消えた箱を指す行を残すと、Mermaid がその ID の箱を作り直してしまう。 */
function toKnownId(rawId: string, ids: ReadonlySet<string>): string | undefined {
  const id = toMermaidId(rawId);
  return ids.has(id) ? id : undefined;
}

/** linkStyle の番号は線の順番なので、線が増減しても同じ線を指すように付け替える。 */
function toEdgeIndexes({ diagram, previousEdges }: KeptLinesInput): ReadonlyMap<number, number> {
  const nextIndexes = new Map(
    diagram.edges.toSorted(byOrder).map((edge, index) => [edge.id, index] as const),
  );

  return new Map(
    previousEdges.toSorted(byOrder).flatMap((edge, index) => {
      const nextIndex = nextIndexes.get(edge.id);
      return nextIndex === undefined ? [] : [[index, nextIndex] as const];
    }),
  );
}
