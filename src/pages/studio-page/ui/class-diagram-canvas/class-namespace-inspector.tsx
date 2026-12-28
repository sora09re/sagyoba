import { Select, Stack } from "@mantine/core";
import type {
  ClassDiagramClass,
  ClassDiagramModel,
  ClassDiagramNamespace,
} from "../../../../entities/flowchart";
import { t } from "../../../../shared/lib/i18n";
import { CommitTextInput } from "../../../../shared/ui/inputs";
import { ElementHeading } from "../../../../shared/ui/canvas";
import type { ClassDiagramCanvasActions } from "./class-diagram-actions";

const nothing = undefined;
const noNamespace = "";

/** 選んだ枠の欄。 */
export function ClassNamespaceInspector({
  actions,
  model,
  namespaceId,
  onClearSelection,
}: {
  readonly actions: ClassDiagramCanvasActions;
  readonly model: ClassDiagramModel;
  readonly namespaceId: string;
  readonly onClearSelection: () => void;
}) {
  const namespace = model.namespaces?.find(({ id }) => id === namespaceId);
  if (namespace === undefined) return nothing;
  return (
    <Stack className="inspector-section" gap="sm">
      <ElementHeading
        removeHint={t("枠だけを消します（中のクラスは残ります）")}
        title={t("枠")}
        onRemove={() => {
          onClearSelection();
          actions.onRemoveNamespace(namespaceId);
        }}
      />
      <CommitTextInput
        label={t("枠の名前")}
        syncKey={`${namespaceId}-name`}
        value={namespace.name}
        onCommit={(name) => {
          if (name.trim() !== "") actions.onRenameNamespace(namespaceId, name.trim());
        }}
      />
    </Stack>
  );
}

/** クラスの欄で、入る枠を選ぶ。枠がない図では出さない。 */
export function ClassNamespaceSelect({
  actions,
  classItem,
  namespaces,
}: {
  readonly actions: ClassDiagramCanvasActions;
  readonly classItem: ClassDiagramClass;
  readonly namespaces: readonly ClassDiagramNamespace[];
}) {
  if (namespaces.length === 0) return nothing;
  return (
    <Select
      allowDeselect={false}
      data={[
        { label: t("枠に入れない"), value: noNamespace },
        ...namespaces.map(({ id, name }) => ({ label: name, value: id })),
      ]}
      label={t("入っている枠")}
      value={classItem.namespaceId ?? noNamespace}
      onChange={(value) => {
        const namespaceId = value === null || value === noNamespace ? undefined : value;
        actions.onMoveToNamespace(classItem.id, namespaceId);
      }}
    />
  );
}
