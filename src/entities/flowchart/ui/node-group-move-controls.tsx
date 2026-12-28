import { t } from "../../../shared/lib/i18n";
import { ActionIcon, Menu, Tooltip } from "@mantine/core";
import { Check, FolderInput, FolderOutput } from "lucide-react";
import { useState } from "react";
import type { NodeGroupMove } from "./use-canvas-groups";

const indentPerDepth = 14;

/** 選んだノードを、位置を変えずにほかのグループへ移す・グループから外すボタン。 */
export function NodeGroupMoveControls({ move }: { readonly move: NodeGroupMove }) {
  // メニューを開いている間は、ボタンのツールチップがメニューに重ならないよう隠す。
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  return (
    <>
      {move.groupItems.length > 0 && (
        <Menu
          opened={isMenuOpen}
          position="top"
          shadow="md"
          width={220}
          withinPortal
          onChange={setIsMenuOpen}
        >
          <Menu.Target>
            <Tooltip disabled={isMenuOpen} label={t("選択ノードを、位置を変えずにグループへ移す")}>
              <ActionIcon aria-label={t("グループに移す")} size="xl" variant="default">
                <FolderInput size={20} />
              </ActionIcon>
            </Tooltip>
          </Menu.Target>
          <Menu.Dropdown aria-label={t("移動先のグループ")}>
            <GroupMenuItems move={move} />
          </Menu.Dropdown>
        </Menu>
      )}
      {move.canRemoveFromGroup && (
        <Tooltip label={t("選択ノードをグループから外す（1つ上の階層へ。位置はそのまま）")}>
          <ActionIcon
            aria-label={t("グループから外す")}
            size="xl"
            variant="default"
            onClick={move.removeFromGroup}
          >
            <FolderOutput size={20} />
          </ActionIcon>
        </Tooltip>
      )}
    </>
  );
}

/** 移動先のグループを、入れ子が分かるように並べる。 */
export function GroupMenuItems({ move }: { readonly move: NodeGroupMove }) {
  return (
    <>
      <Menu.Label>{t("移動先のグループ")}</Menu.Label>
      {move.groupItems.map((item) => (
        <Menu.Item
          key={item.group.id}
          disabled={item.isCurrent}
          rightSection={
            item.isCurrent ? <Check size={14} aria-label={t("現在のグループ")} /> : undefined
          }
          style={{ paddingLeft: 12 + item.depth * indentPerDepth }}
          onClick={() => {
            move.moveToGroup(item.group.id);
          }}
        >
          {item.depth > 0 && (
            <span aria-hidden className="node-group-move-branch">
              └{" "}
            </span>
          )}
          {item.group.label}
        </Menu.Item>
      ))}
    </>
  );
}
