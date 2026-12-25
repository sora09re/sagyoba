import { t } from "../../../../shared/lib/i18n";
import { ClassRelationSymbol } from "./class-relation-symbol";
import { Group, Select, Stack } from "@mantine/core";
import type { ClassDiagramRelation, TextDiagram } from "../../../../entities/flowchart";
import { CommitTextInput } from "../common/commit-text-input";
import { CommitTextarea } from "../common/commit-textarea";
import type { ClassDiagramCanvasActions } from "./class-diagram-actions";

type ClassRelationEditorProps = {
  readonly classOptions: readonly { readonly label: string; readonly value: string }[];
  readonly diagramId: string;
  readonly relation: NonNullable<TextDiagram["classModel"]>["relations"][number];
  readonly onChangeRelation: ClassDiagramCanvasActions["onChangeRelation"];
};

export function ClassRelationEditor({
  classOptions,
  diagramId,
  relation,
  onChangeRelation,
}: ClassRelationEditorProps) {
  return (
    <Stack className="structured-diagram-relation" gap="xs">
      <ClassRelationEndpointFields
        classOptions={classOptions}
        relation={relation}
        onChangeRelation={onChangeRelation}
      />
      <ClassRelationTextFields
        diagramId={diagramId}
        relation={relation}
        onChangeRelation={onChangeRelation}
      />
    </Stack>
  );
}

function ClassRelationEndpointFields({
  classOptions,
  relation,
  onChangeRelation,
}: {
  readonly classOptions: readonly { readonly label: string; readonly value: string }[];
  readonly relation: ClassDiagramRelation;
  readonly onChangeRelation: ClassDiagramCanvasActions["onChangeRelation"];
}) {
  return (
    <Stack gap="xs">
      <Select
        allowDeselect={false}
        data={classRelationTypeOptions}
        label={t("関係")}
        leftSection={<ClassRelationSymbol type={relation.type} />}
        leftSectionWidth={60}
        renderOption={renderRelationOption}
        value={relation.type}
        onChange={(type) => {
          if (isClassRelationType(type)) {
            onChangeRelation(relation.id, { type });
          }
        }}
      />
      <Group gap="xs" grow>
        <Select
          allowDeselect={false}
          data={classOptions}
          label={t("始点")}
          value={relation.fromClassId}
          onChange={(fromClassId) => {
            if (typeof fromClassId === "string") {
              onChangeRelation(relation.id, { fromClassId });
            }
          }}
        />
        <Select
          allowDeselect={false}
          data={classOptions}
          label={t("終点")}
          value={relation.toClassId}
          onChange={(toClassId) => {
            if (typeof toClassId === "string") {
              onChangeRelation(relation.id, { toClassId });
            }
          }}
        />
      </Group>
    </Stack>
  );
}

function ClassRelationTextFields({
  diagramId,
  relation,
  onChangeRelation,
}: {
  readonly diagramId: string;
  readonly relation: ClassDiagramRelation;
  readonly onChangeRelation: ClassDiagramCanvasActions["onChangeRelation"];
}) {
  return (
    <Stack gap="xs">
      <CommitTextarea
        label={t("ラベル")}
        syncKey={`${diagramId}-${relation.id}-label`}
        value={relation.label ?? ""}
        onCommit={(label) => {
          onChangeRelation(relation.id, { label: toOptionalText(label) });
        }}
      />
      <Group gap="xs" grow>
        <CommitTextInput
          label={t("始点多重度")}
          syncKey={`${diagramId}-${relation.id}-from-cardinality`}
          value={relation.fromCardinality ?? ""}
          onCommit={(fromCardinality) => {
            onChangeRelation(relation.id, { fromCardinality: toOptionalText(fromCardinality) });
          }}
        />
        <CommitTextInput
          label={t("終点多重度")}
          syncKey={`${diagramId}-${relation.id}-to-cardinality`}
          value={relation.toCardinality ?? ""}
          onCommit={(toCardinality) => {
            onChangeRelation(relation.id, { toCardinality: toOptionalText(toCardinality) });
          }}
        />
      </Group>
    </Stack>
  );
}

function toOptionalText(value: string): string | undefined {
  return value.trim() === "" ? undefined : value;
}

const classRelationTypeOptions = [
  { label: t("関連"), value: "association" },
  { label: t("依存"), value: "dependency" },
  { label: t("継承"), value: "extension" },
  { label: t("実装"), value: "implementation" },
  { label: t("集約"), value: "aggregation" },
  { label: t("合成"), value: "composition" },
] as const;

function isClassRelationType(value: string | null): value is ClassDiagramRelation["type"] {
  return (
    value === "aggregation" ||
    value === "association" ||
    value === "composition" ||
    value === "dependency" ||
    value === "extension" ||
    value === "implementation"
  );
}

function renderRelationOption({
  option,
}: {
  readonly option: { readonly value: string; readonly label: string };
}) {
  return (
    <Group gap="xs">
      {isClassRelationType(option.value) ? <ClassRelationSymbol type={option.value} /> : undefined}
      <span>{option.label}</span>
    </Group>
  );
}
