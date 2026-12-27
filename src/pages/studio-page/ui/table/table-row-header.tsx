import { ActionIcon, Menu, Tooltip } from "@mantine/core";
import { MessageSquarePlus, PanelRightOpen } from "lucide-react";
import { use } from "react";
import type { TableRow } from "../../../../entities/flowchart";
import { t } from "../../../../shared/lib/i18n";
import { CardPinsContext, CommentOnElementContext } from "../comments/start-comment-context";
import { TableRowMenuItems, type RowMenuActions } from "./table-row-menu";
import { TableRowNumber } from "./table-row-number";
import type { RowDrag } from "./use-row-drag";

type TableRowHeaderProps = {
  readonly drag: RowDrag;
  readonly menu: RowMenuActions;
  readonly onOpen: (rowId: string) => void;
  readonly row: TableRow;
};

/** 行の左の見出し。番号を押すと行を選び、右クリックか長押しでメニューが開き、ドラッグすると行が動く。 */
export function TableRowHeader({
  drag,
  menu,
  onOpen,
  row: { cells, id, number, writtenName },
}: TableRowHeaderProps) {
  const pins = use(CardPinsContext)?.(id);
  const startComment = use(CommentOnElementContext);
  const name = cells[0] === "" ? t("{0}行目", number) : cells[0];
  return (
    <Menu
      shadow="md"
      // 選択が外れた後の中身を、閉じる動きの間に見せない。
      transitionProps={{ duration: 0 }}
      onOpen={() => {
        menu.selection.selectForMenu(id);
      }}
    >
      <Menu.ContextMenu>
        <th className="table-row-header" scope="row" {...drag.toHeaderProps(id, name)}>
          <TableRowNumber
            isMovable={drag.isEnabled}
            number={number}
            rowId={id}
            selection={menu.selection}
          />
          {pins !== undefined && <span className="table-row-pins">{pins}</span>}
          <span className="table-row-buttons">
            <Tooltip label={t("行を開く")}>
              <ActionIcon
                aria-label={t("「{0}」を開く", name)}
                color="gray"
                size="sm"
                variant="subtle"
                onClick={() => {
                  onOpen(id);
                }}
              >
                <PanelRightOpen size={14} />
              </ActionIcon>
            </Tooltip>
            {/* コメントは1列目の値で行を指すので、値のない行には付けられない。 */}
            {startComment !== undefined && writtenName !== "" && (
              <Tooltip label={t("コメント")}>
                <ActionIcon
                  aria-label={t("「{0}」にコメントする", name)}
                  color="gray"
                  size="sm"
                  variant="subtle"
                  onClick={() => {
                    startComment(id);
                  }}
                >
                  <MessageSquarePlus size={14} />
                </ActionIcon>
              </Tooltip>
            )}
          </span>
        </th>
      </Menu.ContextMenu>
      <Menu.Dropdown>
        <TableRowMenuItems {...menu} />
      </Menu.Dropdown>
    </Menu>
  );
}
