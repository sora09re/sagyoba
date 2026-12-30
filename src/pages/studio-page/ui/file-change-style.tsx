import type { FlowChangeHighlight } from "./flowchart-canvas/flow-change-highlight-context";

const noStyle = undefined;
const boxAttributes = [
  "data-class-id",
  "data-class-note-id",
  "data-class-namespace-id",
  "data-state-id",
  "data-er-entity-id",
  "data-mindmap-topic-id",
];
const shapeAttributes = [
  "data-er-relationship-id",
  "data-fragment-id",
  "data-message-id",
  "data-note-id",
  "data-participant-id",
];

/** ファイルの変更で変わった要素を、少しのあいだ光らせる（フローチャート以外の図）。 */
export function FileChangeStyle({
  edgeIds,
  nodeIds,
  scope,
}: FlowChangeHighlight & {
  /** 光らせる範囲のセレクター。左右に並べた図に、同じ ID の要素があることもある。 */
  readonly scope: string;
}) {
  const ids = [...nodeIds, ...edgeIds].map((id) => CSS.escape(id));
  if (ids.length === 0) return noStyle;
  const toSelector = (attributes: readonly string[]) =>
    ids.flatMap((id) => attributes.map((attribute) => `[${attribute}="${id}"]`)).join(",");
  const edgeSelector = edgeIds
    .map((id) => `,.react-flow__edge[data-id="${CSS.escape(id)}"]`)
    .join("");

  return (
    <style>
      {`${scope} {
${toSelector(boxAttributes)} { animation: flow-file-changed 900ms ease-out 4; box-shadow: 0 0 0 4px rgb(245 158 11 / 65%); }
${toSelector(shapeAttributes)}${edgeSelector} { animation: shape-file-changed 900ms ease-out 4; filter: drop-shadow(0 0 3px rgb(245 158 11)); }
@media (prefers-reduced-motion: reduce) { ${toSelector([...boxAttributes, ...shapeAttributes])}${edgeSelector} { animation: none; } }
}`}
    </style>
  );
}
