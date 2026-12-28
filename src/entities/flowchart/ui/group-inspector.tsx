import { t } from "../../../shared/lib/i18n";
import { Button, Select, Stack, Text } from "@mantine/core";
import { Ungroup } from "lucide-react";
import { byOrder } from "../../../shared/lib/ordered-items";
import { canFlowchartModeHaveGroupKinds } from "../model/flowchart-node-kinds";
import { isDescendantGroup } from "../model/flowchart-group";
import type {
  FlowchartDiagram,
  FlowchartDirection,
  FlowchartGroup,
  FlowchartGroupKind,
} from "../model/types";
import { CommitTextInput, CommitTextarea } from "../../../shared/ui/inputs";
import { ElementHeading } from "../../../shared/ui/canvas";
import {
  groupDirectionOptions,
  groupInstancesPlaceholder,
  groupKindOptions,
  toGroupDirection,
  toGroupDirectionValue,
  toGroupKind,
  toGroupKindValue,
} from "./inspector-options";

const rootGroupValue = "root-group";

type GroupInspectorProps = {
  readonly diagram: FlowchartDiagram;
  readonly group: FlowchartGroup;
  readonly onChangeGroupDirection: (
    groupId: string,
    direction: FlowchartDirection | undefined,
  ) => void;
  readonly onChangeGroupInstances: (groupId: string, instances: string) => void;
  readonly onChangeGroupKind: (groupId: string, kind: FlowchartGroupKind) => void;
  readonly onChangeGroupLabel: (groupId: string, label: string) => void;
  readonly onChangeGroupParent: (groupId: string, parentGroupId: string | undefined) => void;
  readonly onChangeGroupTechnology: (groupId: string, technology: string) => void;
  readonly onDeleteGroup: (groupId: string) => void;
  readonly onUngroup: (groupId: string) => void;
};

type GroupEditorActions = Omit<GroupInspectorProps, "diagram" | "group">;

/** キャンバスで選んだグループの欄。 */
export function GroupInspector({ diagram, group, ...actions }: GroupInspectorProps) {
  const groups = diagram.groups ?? [];
  // デプロイメント図の枠は、デプロイメントノードかグループかを選ぶ。
  // デプロイメントノードには技術（例: Docker、nginx）と台数を書く。
  const hasGroupKinds = canFlowchartModeHaveGroupKinds(diagram.mode);

  return (
    <Stack className="inspector-section" gap="sm">
      <ElementHeading
        removeHint={t("グループと、中のノードを削除")}
        title={t("グループ")}
        onRemove={() => {
          actions.onDeleteGroup(group.id);
        }}
      />
      <CommitTextarea
        label={t("タイトル")}
        syncKey={group.id}
        value={group.label}
        onCommit={(value) => {
          actions.onChangeGroupLabel(group.id, value);
        }}
      />
      {hasGroupKinds && <DeploymentGroupFields actions={actions} group={group} />}
      <Select
        allowDeselect={false}
        data={groupDirectionOptions}
        label={t("向き")}
        value={toGroupDirectionValue(group.direction)}
        onChange={(value) => {
          actions.onChangeGroupDirection(group.id, toGroupDirection(value));
        }}
      />
      <Select
        allowDeselect={false}
        data={toParentGroupOptions(groups, group.id)}
        label={t("親グループ")}
        value={group.parentGroupId ?? rootGroupValue}
        onChange={(value) => {
          actions.onChangeGroupParent(group.id, toParentGroupId(value));
        }}
      />
      <Button
        leftSection={<Ungroup size={16} />}
        size="xs"
        title={t("枠だけを消し、中身は1つ上の階層へ戻します")}
        variant="default"
        onClick={() => {
          actions.onUngroup(group.id);
        }}
      >
        {t("グループを解除")}
      </Button>
    </Stack>
  );
}

/** デプロイメント図の枠の種類と、デプロイメントノードの技術と台数。 */
function DeploymentGroupFields({
  actions,
  group,
}: {
  readonly actions: GroupEditorActions;
  readonly group: FlowchartGroup;
}) {
  const kind = toGroupKindValue(group);

  return (
    <>
      <Select
        allowDeselect={false}
        data={groupKindOptions}
        description={t("グループは、クラウドの事業者や会社などのまとまりです")}
        label={t("種類")}
        value={kind}
        onChange={(value) => {
          actions.onChangeGroupKind(group.id, toGroupKind(value));
        }}
      />
      {kind === "deployment-node" && (
        <>
          <CommitTextInput
            label={t("技術")}
            placeholder={t("例: Docker、nginx、Amazon ECS")}
            syncKey={`${group.id}:technology`}
            value={group.technology ?? ""}
            onCommit={(technology) => {
              actions.onChangeGroupTechnology(group.id, technology);
            }}
          />
          <CommitTextInput
            label={t("台数")}
            leftSection={<Text size="sm">x</Text>}
            placeholder={groupInstancesPlaceholder}
            syncKey={`${group.id}:instances`}
            value={group.instances ?? ""}
            onCommit={(instances) => {
              actions.onChangeGroupInstances(group.id, instances);
            }}
          />
        </>
      )}
    </>
  );
}

function toParentGroupOptions(groups: readonly FlowchartGroup[], groupId: string) {
  return [
    { label: t("ルート"), value: rootGroupValue },
    ...groups
      .filter((group) => group.id !== groupId && !isDescendantGroup(groups, group.id, groupId))
      .toSorted(byOrder)
      .map((group) => ({ label: group.label, value: group.id })),
  ];
}

function toParentGroupId(value: string | null): string | undefined {
  return value === null || value === rootGroupValue ? undefined : value;
}
