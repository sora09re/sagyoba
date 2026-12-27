import { t } from "../../../shared/lib/i18n";
import type { SequenceFragmentKind } from "./sequence-diagram-types";

type FragmentKindDefinition = {
  readonly branchKeyword?: "and" | "else" | "option";
  readonly defaultBranchLabel?: string;
  readonly defaultLabel: string;
  readonly id: SequenceFragmentKind;
  readonly keyword: string;
  readonly label: string;
};

/** キャンバスで選べる枠の種類。並びは、選ぶ欄に出す順。 */
export const sequenceFragmentKinds = [
  { defaultLabel: t("繰り返し条件"), id: "loop", keyword: "loop", label: t("loop（繰り返し）") },
  {
    branchKeyword: "else",
    defaultBranchLabel: t("その他"),
    defaultLabel: t("条件"),
    id: "alt",
    keyword: "alt",
    label: t("alt（条件分岐）"),
  },
  { defaultLabel: t("条件"), id: "opt", keyword: "opt", label: t("opt（あれば）") },
  {
    branchKeyword: "and",
    defaultBranchLabel: t("並行処理"),
    defaultLabel: t("並行処理"),
    id: "parallel",
    keyword: "par",
    label: t("par（並行）"),
  },
  {
    branchKeyword: "option",
    defaultBranchLabel: t("代替"),
    defaultLabel: t("重要区間"),
    id: "critical",
    keyword: "critical",
    label: t("critical（重要区間）"),
  },
  { defaultLabel: t("中断条件"), id: "break", keyword: "break", label: t("break（中断）") },
] as const satisfies readonly FragmentKindDefinition[];

function isSequenceFragmentKind(kind: unknown): kind is SequenceFragmentKind {
  return sequenceFragmentKinds.some((candidate) => candidate.id === kind);
}

export function resolveSequenceFragmentKind(kind: SequenceFragmentKind): FragmentKindDefinition {
  return (
    sequenceFragmentKinds.find((candidate) => candidate.id === kind) ?? sequenceFragmentKinds[0]
  );
}

/** else・and・option で区切りを足せる種類か。 */
export function canHaveSequenceBranches(kind: SequenceFragmentKind): boolean {
  return resolveSequenceFragmentKind(kind).branchKeyword !== undefined;
}

export function toSequenceFragmentKind(value: unknown): SequenceFragmentKind | undefined {
  return isSequenceFragmentKind(value) ? value : undefined;
}
