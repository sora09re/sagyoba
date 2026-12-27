import { Select, Stack } from "@mantine/core";
import type { ClassDiagramClass, ClassDiagramModel } from "../../../../entities/class-diagram";
import { t } from "../../../../shared/lib/i18n";
import { CommitTextInput } from "../common/commit-text-input";
import { ElementHeading } from "../common/element-heading";
import type { ClassDiagramCanvasActions } from "./class-diagram-actions";
import { ClassMemberInspector } from "./class-member-inspector";
import { ClassNamespaceSelect } from "./class-namespace-inspector";

const noInspector = undefined;

/** 選んだクラスの欄。 */
export function SelectedClassInspector({
  actions,
  classId,
  model,
  onClearSelection,
}: {
  readonly actions: ClassDiagramCanvasActions;
  readonly classId: string;
  readonly model: ClassDiagramModel;
  readonly onClearSelection: () => void;
}) {
  const classItem = model.classes.find(({ id }) => id === classId);
  if (classItem === undefined) return noInspector;
  const stereotype = classItem.stereotype ?? "class";

  return (
    <Stack className="inspector-section" gap="sm">
      <ElementHeading
        title={t("クラス")}
        onRemove={() => {
          onClearSelection();
          actions.onRemoveClass(classItem.id);
        }}
      />
      <CommitTextInput
        label={t("クラス名")}
        syncKey={`${classItem.id}-name`}
        value={classItem.name}
        onCommit={(name) => {
          actions.onChangeClass(classItem.id, { name });
        }}
      />
      <Select
        allowDeselect={false}
        data={classStereotypeOptions}
        label={t("種別")}
        value={stereotype}
        onChange={(nextStereotype) => {
          if (isClassStereotype(nextStereotype)) {
            actions.onChangeClass(classItem.id, { stereotype: nextStereotype });
          }
        }}
      />
      <ClassNamespaceSelect
        actions={actions}
        classItem={classItem}
        namespaces={model.namespaces ?? []}
      />
      <ClassMemberInspector
        actions={actions}
        classId={classItem.id}
        memberType="attribute"
        members={classItem.attributes}
        title={stereotype === "enumeration" ? t("値") : t("属性")}
      />
      {stereotype === "enumeration" ? undefined : (
        <ClassMemberInspector
          actions={actions}
          classId={classItem.id}
          memberType="method"
          members={classItem.methods}
          title={t("メソッド")}
        />
      )}
    </Stack>
  );
}

const classStereotypeOptions = [
  { label: t("クラス"), value: "class" },
  { label: t("抽象クラス"), value: "abstract" },
  { label: t("インターフェース"), value: "interface" },
  { label: t("列挙型"), value: "enumeration" },
] as const;

function isClassStereotype(
  value: string | null,
): value is Exclude<ClassDiagramClass["stereotype"], undefined> {
  return (
    value === "abstract" || value === "class" || value === "enumeration" || value === "interface"
  );
}
