import { t } from "../../../shared/lib/i18n";
import { ActionIcon, Menu, Text, Tooltip } from "@mantine/core";
import { Check, FolderInput, FolderOutput } from "lucide-react";
import { useState } from "react";
import type { CompositeMove } from "./use-state-selection-actions";

const indentPerDepth = 14;

/**
 * 選んだ状態を、位置を変えずにほかの複合状態へ移す・複合状態から外すボタン。
 * 移すと Mermaid に書けなくなる遷移ができる先は選べず、理由を添える。
 */
export function StateCompositeMoveControls({ move }: { readonly move: CompositeMove }) {
  // メニューを開いている間は、ボタンのツールチップがメニューに重ならないよう隠す。
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  return (
    <>
      {move.items.length > 0 && (
        <Menu
          opened={isMenuOpen}
          position="top"
          shadow="md"
          width={280}
          withinPortal
          onChange={setIsMenuOpen}
        >
          <Menu.Target>
            <Tooltip
              disabled={isMenuOpen}
              label={t("選択した状態を、位置を変えずに複合状態へ移す")}
            >
              <ActionIcon aria-label={t("複合状態に移す")} size="xl" variant="default">
                <FolderInput size={20} />
              </ActionIcon>
            </Tooltip>
          </Menu.Target>
          <Menu.Dropdown aria-label={t("移動先の複合状態")}>
            <Menu.Label>{t("移動先の複合状態")}</Menu.Label>
            {move.items.map((item) => (
              <Menu.Item
                key={item.id}
                disabled={item.isCurrent || item.disabledReason !== undefined}
                rightSection={
                  item.isCurrent ? <Check size={14} aria-label={t("今の複合状態")} /> : undefined
                }
                style={{ paddingLeft: 12 + item.depth * indentPerDepth }}
                onClick={() => {
                  move.moveToComposite(item.id);
                }}
              >
                {item.depth > 0 && (
                  <span aria-hidden className="state-move-branch">
                    └{" "}
                  </span>
                )}
                {item.label}
                {item.disabledReason !== undefined && !item.isCurrent && (
                  <Text component="span" display="block" size="xs" c="dimmed">
                    {item.disabledReason}
                  </Text>
                )}
              </Menu.Item>
            ))}
          </Menu.Dropdown>
        </Menu>
      )}
      {move.canRemoveFromComposite && (
        <Tooltip label={t("選択した状態を複合状態から外す（1つ上の階層へ。位置はそのまま）")}>
          <ActionIcon
            aria-label={t("複合状態から外す")}
            size="xl"
            variant="default"
            onClick={move.removeFromComposite}
          >
            <FolderOutput size={20} />
          </ActionIcon>
        </Tooltip>
      )}
    </>
  );
}
