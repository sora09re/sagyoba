import { t } from "../../../../shared/lib/i18n";
import type { ErDiagramCardinality } from "../../../../entities/er-diagram";

const notations = {
  one: { many: false, optional: false },
  "zero-or-one": { many: false, optional: true },
  "one-or-more": { many: true, optional: false },
  "zero-or-more": { many: true, optional: true },
} as const;

const descriptions = {
  one: t("必ず1件"),
  "zero-or-one": t("0件または1件"),
  "one-or-more": t("1件以上"),
  "zero-or-more": t("0件以上"),
} as const;

export function ErCardinalitySymbol({
  cardinality,
  x = 0,
  y = 0,
  angle = 0,
}: {
  readonly cardinality: ErDiagramCardinality;
  readonly x?: number;
  readonly y?: number;
  /** 記号の向き。0 は、左にある箱の右の辺に付く向き。 */
  readonly angle?: number;
}) {
  const { many, optional } = notations[cardinality];
  return (
    <g
      aria-label={descriptions[cardinality]}
      className="er-cardinality-symbol"
      data-cardinality={cardinality}
      transform={`translate(${x} ${y}) rotate(${angle})`}
    >
      <path d={many ? "M 1 -6 L 9 0 L 1 6 M 1 0 H 9" : "M 4 -6 V 6"} />
      {optional ? <circle cx={15} cy={0} r={3.5} /> : <path d="M 14 -6 V 6" />}
    </g>
  );
}

export function ErCardinalityIcon({ cardinality }: { readonly cardinality: ErDiagramCardinality }) {
  return (
    <svg aria-hidden="true" height={20} viewBox="-2 -9 26 18" width={30}>
      <path d="M 0 0 H 23" fill="none" stroke="currentColor" strokeWidth={1.5} />
      <ErCardinalitySymbol cardinality={cardinality} />
    </svg>
  );
}
