import { t } from "../../../shared/lib/i18n";
import type { SequenceParticipantKind } from "./sequence-diagram-types";

export type SequenceParticipantKindDefinition = {
  readonly id: SequenceParticipantKind;
  readonly label: string;
  readonly mermaidKeyword: "actor" | "participant";
  readonly mermaidType?: string;
};

const participantKind = {
  id: "participant",
  label: t("参加者"),
  mermaidKeyword: "participant",
} as const satisfies SequenceParticipantKindDefinition;

export const sequenceParticipantKinds = [
  participantKind,
  {
    id: "actor",
    label: t("アクター"),
    mermaidKeyword: "actor",
  },
  {
    id: "boundary",
    label: t("境界"),
    mermaidKeyword: "participant",
    mermaidType: "boundary",
  },
  {
    id: "control",
    label: t("制御"),
    mermaidKeyword: "participant",
    mermaidType: "control",
  },
  {
    id: "entity",
    label: t("エンティティ"),
    mermaidKeyword: "participant",
    mermaidType: "entity",
  },
  {
    id: "database",
    label: t("データベース"),
    mermaidKeyword: "participant",
    mermaidType: "database",
  },
  {
    id: "collections",
    label: t("コレクション"),
    mermaidKeyword: "participant",
    mermaidType: "collections",
  },
  {
    id: "queue",
    label: t("キュー"),
    mermaidKeyword: "participant",
    mermaidType: "queue",
  },
] as const satisfies readonly SequenceParticipantKindDefinition[];

const participantKindById = new Map(
  sequenceParticipantKinds.map((kindDefinition) => [kindDefinition.id, kindDefinition]),
);
const participantKindIds = new Set<string>(
  sequenceParticipantKinds.map((kindDefinition) => kindDefinition.id),
);

export function isSequenceParticipantKind(value: unknown): value is SequenceParticipantKind {
  return typeof value === "string" && participantKindIds.has(value);
}

export function resolveSequenceParticipantKind(
  kind: SequenceParticipantKind | undefined,
): SequenceParticipantKindDefinition {
  return participantKindById.get(kind ?? "participant") ?? participantKind;
}
