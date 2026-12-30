import { t } from "../../../../shared/lib/i18n";
import { Button, Group, Select, Text } from "@mantine/core";
import { NodeToolbar, Position } from "@xyflow/react";
import { Trash2, Ungroup } from "lucide-react";
import type { StateDiagramDirection, StateDiagramState } from "../../../../entities/flowchart";

const outerDirectionValue = "outer";

const directionOptions = [
  { label: t("外側の向きに従う"), value: outerDirectionValue },
  { label: t("上から下"), value: "TB" },
  { label: t("下から上"), value: "BT" },
  { label: t("左から右"), value: "LR" },
  { label: t("右から左"), value: "RL" },
] as const;

export type CompositeToolbarActions = {
  readonly onChangeDirection: (
    stateId: string,
    direction: StateDiagramDirection | undefined,
  ) => void;
  readonly onDelete: (stateId: string) => void;
  readonly onUngroup: (stateId: string) => void;
};

/** 選んだ複合状態の枠の上に出す操作（向き・解除・削除）。親のラベルを隠さないよう右寄せで出す。 */
export function StateCompositeToolbar({
  actions,
  composite,
}: {
  readonly actions: CompositeToolbarActions;
  readonly composite: StateDiagramState;
}) {
  return (
    <NodeToolbar
      align="end"
      className="state-composite-toolbar nodrag nopan nowheel"
      isVisible
      nodeId={composite.id}
      offset={20}
      position={Position.Top}
    >
      <Group
        gap={6}
        role="toolbar"
        aria-label={t("複合状態「{0}」の操作", composite.label)}
        wrap="nowrap"
      >
        <Text component="span" size="xs" c="dimmed">
          {t("向き")}
        </Text>
        <Select
          allowDeselect={false}
          aria-label={t("複合状態の向き")}
          comboboxProps={{ withinPortal: true }}
          data={directionOptions}
          size="xs"
          value={composite.direction ?? outerDirectionValue}
          w={150}
          onChange={(value) => {
            actions.onChangeDirection(composite.id, isDirection(value) ? value : undefined);
          }}
        />
        <Button
          aria-label={t("複合状態を解除")}
          leftSection={<Ungroup size={14} />}
          size="xs"
          title={t(
            "枠だけを消し、中の状態を1つ上の階層へ戻します（複合状態につながる遷移は消えます）",
          )}
          variant="default"
          onClick={() => {
            actions.onUngroup(composite.id);
          }}
        >
          {t("解除")}
        </Button>
        <Button
          aria-label={t("複合状態を削除")}
          color="red"
          leftSection={<Trash2 size={14} />}
          size="xs"
          title={t("中の状態もまとめて削除します（元に戻せます）")}
          variant="light"
          onClick={() => {
            actions.onDelete(composite.id);
          }}
        >
          {t("削除")}
        </Button>
      </Group>
    </NodeToolbar>
  );
}

function isDirection(value: string | null): value is StateDiagramDirection {
  return value === "BT" || value === "LR" || value === "RL" || value === "TB";
}
