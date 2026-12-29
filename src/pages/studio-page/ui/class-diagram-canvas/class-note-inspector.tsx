import { Select, Stack } from "@mantine/core";
import type { ClassDiagramModel } from "../../../../entities/flowchart";
import { t } from "../../../../shared/lib/i18n";
import { ElementHeading } from "../../../../shared/ui/controls";
import type { ClassDiagramCanvasActions } from "./class-diagram-actions";

/** 選んだ付箋の欄。文は付箋の上で書き換えるので、ここでは付け先だけを選ぶ。 */
export function ClassNoteInspector({
  actions,
  model,
  noteId,
  onClearSelection,
}: {
  readonly actions: ClassDiagramCanvasActions;
  readonly model: ClassDiagramModel;
  readonly noteId: string;
  readonly onClearSelection: () => void;
}) {
  const note = model.notes?.find((item) => item.id === noteId);
  if (note === undefined) return noInspector;

  return (
    <Stack className="inspector-section" gap="sm">
      <ElementHeading
        title={t("付箋")}
        onRemove={() => {
          onClearSelection();
          actions.onRemoveNote(note.id);
        }}
      />
      <Select
        allowDeselect={false}
        data={[
          { label: t("どこにも付けない"), value: unattached },
          ...model.classes.map((classItem) => ({ label: classItem.name, value: classItem.id })),
        ]}
        label={t("付け先のクラス")}
        value={note.classId ?? unattached}
        onChange={(classId) => {
          const isAttached = classId !== null && classId !== unattached;
          actions.onChangeNote(note.id, { classId: isAttached ? classId : undefined });
        }}
      />
    </Stack>
  );
}

const noInspector = undefined;
const unattached = "";
