import { t } from "../../../shared/lib/i18n";
import type {
  SequenceFragmentKind,
  SequenceNotePlacement,
} from "../../../entities/sequence-diagram";

const sequenceFragmentKindOptions = [
  { label: "Loop", value: "loop" },
  { label: "Alt", value: "alt" },
  { label: "Opt", value: "opt" },
  { label: "Parallel", value: "parallel" },
  { label: "Critical Region", value: "critical" },
  { label: "Break", value: "break" },
] as const;

export const notePlacementOptions = [
  { label: t("左側"), value: "left-of" },
  { label: t("上にまたがる"), value: "over" },
  { label: t("右側"), value: "right-of" },
] as const;

export function toSequenceNotePlacement(value: string | null): SequenceNotePlacement | undefined {
  if (value === "left-of" || value === "over" || value === "right-of") {
    return value;
  }

  return undefined;
}

export function getSequenceFragmentKindLabel(kind: SequenceFragmentKind): string {
  return sequenceFragmentKindOptions.find((option) => option.value === kind)?.label ?? kind;
}
