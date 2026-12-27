import { ActionIcon, Button, Menu } from "@mantine/core";
import { Ellipsis, Trash2, X } from "lucide-react";
import { t } from "../../../../shared/lib/i18n";
import { TableRowMenuItems, type RowMenuActions } from "./table-row-menu";

/** 行を選んでいるあいだ、表の下に重ねて出す帯。表の位置は動かさない。 */
export function SelectedRowsBar(actions: RowMenuActions) {
  const { onRemove, selection } = actions;
  const count = selection.ids.size;
  const look = { color: "gray", size: "compact-sm", variant: "subtle" } as const;
  return (
    <div aria-label={t("選択中の行")} className="table-selection" role="toolbar">
      <span aria-live="polite">{t("{0}行を選択中", count)}</span>
      <Menu position="top" shadow="md" transitionProps={{ duration: 0 }}>
        <Menu.Target>
          <Button {...look} leftSection={<Ellipsis size={14} />}>
            {t("操作")}
          </Button>
        </Menu.Target>
        <Menu.Dropdown>
          <TableRowMenuItems {...actions} />
        </Menu.Dropdown>
      </Menu>
      <Button {...look} color="red" leftSection={<Trash2 size={14} />} onClick={onRemove}>
        {t("削除")}
      </Button>
      <ActionIcon
        aria-label={t("行の選択を解除")}
        color="gray"
        size="sm"
        variant="subtle"
        onClick={selection.clear}
      >
        <X size={14} />
      </ActionIcon>
    </div>
  );
}
