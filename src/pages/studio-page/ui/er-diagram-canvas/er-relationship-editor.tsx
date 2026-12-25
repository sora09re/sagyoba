import { t } from "../../../../shared/lib/i18n";
import { Checkbox, Group, Select, Stack } from "@mantine/core";
import type {
  ErDiagramCardinality,
  ErDiagramRelationship,
  TextDiagram,
} from "../../../../entities/flowchart";
import { ErCardinalityIcon } from "./er-cardinality-symbol";
import { CommitTextarea } from "../common/commit-textarea";
import type { ErDiagramCanvasActions } from "./er-diagram-actions";

type ErRelationshipEditorProps = {
  readonly diagramId: string;
  readonly entityOptions: readonly { readonly label: string; readonly value: string }[];
  readonly relationship: NonNullable<TextDiagram["erModel"]>["relationships"][number];
  readonly onChangeRelationship: ErDiagramCanvasActions["onChangeRelationship"];
};

export function ErRelationshipEditor({
  diagramId,
  entityOptions,
  relationship,
  onChangeRelationship,
}: ErRelationshipEditorProps) {
  return (
    <Stack className="structured-diagram-relation" gap="xs">
      <ErRelationshipEndpointFields
        entityOptions={entityOptions}
        relationship={relationship}
        onChangeRelationship={onChangeRelationship}
      />
      <ErRelationshipCardinalityFields
        relationship={relationship}
        onChangeRelationship={onChangeRelationship}
      />
      <ErRelationshipLabelField
        diagramId={diagramId}
        relationship={relationship}
        onChangeRelationship={onChangeRelationship}
      />
    </Stack>
  );
}

function ErRelationshipEndpointFields({
  entityOptions,
  relationship,
  onChangeRelationship,
}: {
  readonly entityOptions: readonly { readonly label: string; readonly value: string }[];
  readonly relationship: ErDiagramRelationship;
  readonly onChangeRelationship: ErDiagramCanvasActions["onChangeRelationship"];
}) {
  return (
    <Group gap="xs" grow>
      <Select
        allowDeselect={false}
        data={entityOptions}
        label={t("始点")}
        value={relationship.fromEntityId}
        onChange={(fromEntityId) => {
          if (typeof fromEntityId === "string") {
            onChangeRelationship(relationship.id, { fromEntityId });
          }
        }}
      />
      <Select
        allowDeselect={false}
        data={entityOptions}
        label={t("終点")}
        value={relationship.toEntityId}
        onChange={(toEntityId) => {
          if (typeof toEntityId === "string") {
            onChangeRelationship(relationship.id, { toEntityId });
          }
        }}
      />
    </Group>
  );
}

function ErRelationshipCardinalityFields({
  relationship,
  onChangeRelationship,
}: {
  readonly relationship: ErDiagramRelationship;
  readonly onChangeRelationship: ErDiagramCanvasActions["onChangeRelationship"];
}) {
  return (
    <Group gap="xs" grow>
      <Select
        allowDeselect={false}
        data={cardinalityOptions}
        label={t("始点多重度")}
        leftSection={<ErCardinalityIcon cardinality={relationship.fromCardinality} />}
        leftSectionWidth={38}
        renderOption={renderCardinalityOption}
        value={relationship.fromCardinality}
        onChange={(fromCardinality) => {
          if (isCardinality(fromCardinality)) {
            onChangeRelationship(relationship.id, { fromCardinality });
          }
        }}
      />
      <Select
        allowDeselect={false}
        data={cardinalityOptions}
        label={t("終点多重度")}
        leftSection={<ErCardinalityIcon cardinality={relationship.toCardinality} />}
        leftSectionWidth={38}
        renderOption={renderCardinalityOption}
        value={relationship.toCardinality}
        onChange={(toCardinality) => {
          if (isCardinality(toCardinality)) {
            onChangeRelationship(relationship.id, { toCardinality });
          }
        }}
      />
    </Group>
  );
}

function ErRelationshipLabelField({
  diagramId,
  relationship,
  onChangeRelationship,
}: {
  readonly diagramId: string;
  readonly relationship: ErDiagramRelationship;
  readonly onChangeRelationship: ErDiagramCanvasActions["onChangeRelationship"];
}) {
  return (
    <Group gap="xs" grow>
      <CommitTextarea
        label={t("ラベル")}
        syncKey={`${diagramId}-${relationship.id}-relationship-label`}
        value={relationship.label}
        onCommit={(label) => {
          onChangeRelationship(relationship.id, { label });
        }}
      />
      <Checkbox
        checked={relationship.identifying === true}
        label={t("識別関係")}
        mt={26}
        onChange={(event) => {
          onChangeRelationship(relationship.id, { identifying: event.currentTarget.checked });
        }}
      />
    </Group>
  );
}

const cardinalityOptions = [
  { label: "1", value: "one" },
  { label: "0..1", value: "zero-or-one" },
  { label: "1..*", value: "one-or-more" },
  { label: "0..*", value: "zero-or-more" },
] as const;

function isCardinality(value: string | null): value is ErDiagramCardinality {
  return (
    value === "one" ||
    value === "one-or-more" ||
    value === "zero-or-more" ||
    value === "zero-or-one"
  );
}

function renderCardinalityOption({
  option,
}: {
  readonly option: { readonly value: string; readonly label: string };
}) {
  return (
    <Group gap="xs">
      {isCardinality(option.value) ? <ErCardinalityIcon cardinality={option.value} /> : undefined}
      <span>{option.label}</span>
    </Group>
  );
}
