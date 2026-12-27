import { Menu } from "@mantine/core";
import { ArrowDown, ArrowDownToLine, ArrowUp, ArrowUpToLine, CopyPlus, Trash2 } from "lucide-react";
import type { RowPlace, TableRow } from "../../../../entities/flowchart";
import { t } from "../../../../shared/lib/i18n";
import type { RowSelection } from "./use-row-selection";

/** 選んだ行への操作。 */
export type RowMenuActions = {
  /** 列で並べているあいだは、ファイルの順が画面に出ないので、足すのも動かすのも止める。 */
  readonly isOrdered: boolean;
  /** 空の行を足して、書き始める。 */
  readonly onAdd: (place: RowPlace) => void;
  /** 行を写してすぐ下に足し、名前を書き始める。 */
  readonly onDuplicate: (rowId: string) => void;
  readonly onRemove: () => void;
  readonly selection: RowSelection;
  /** 検索と絞り込みに合う行を、画面の順に並べたもの。 */
  readonly shown: readonly TableRow[];
};

/** 選んだ行のメニューの中身。行の番号の右クリックと、下に出る帯で使う。 */
export function TableRowMenuItems({
  isOrdered,
  onAdd,
  onDuplicate,
  onRemove,
  selection: { ids, move, rows },
  shown,
}: RowMenuActions) {
  const first = rows.at(0);
  const last = rows.at(-1);
  // 絞り込んでいるときも、画面で隣に見えている行を越えて動かす。
  const top = shown.findIndex(({ id }) => id === first?.id);
  const bottom = shown.findIndex(({ id }) => id === last?.id);
  const previous = shown.slice(0, Math.max(0, top)).at(-1);
  const next = shown.at(bottom + 1);
  const add = (row: TableRow | undefined, side: RowPlace["side"]) => {
    if (row !== undefined) onAdd({ rowId: row.id, side });
  };
  /** 選んだ行を、隣の行 row の向こうへ動かす。 */
  const moveBeyond = (row: TableRow | undefined, side: RowPlace["side"]) => {
    if (first !== undefined && row !== undefined) move(first.id, { rowId: row.id, side });
  };
  return (
    <>
      {!isOrdered && (
        <Menu.Label>{t("列の並べ替えをやめると、行の追加と移動ができます。")}</Menu.Label>
      )}
      <Menu.Item
        disabled={!isOrdered}
        leftSection={<ArrowUpToLine size={14} />}
        onClick={() => {
          add(first, "above");
        }}
      >
        {t("上に行を追加")}
      </Menu.Item>
      <Menu.Item
        disabled={!isOrdered}
        leftSection={<ArrowDownToLine size={14} />}
        onClick={() => {
          add(last, "below");
        }}
      >
        {t("下に行を追加")}
      </Menu.Item>
      {first !== undefined && ids.size === 1 && (
        <Menu.Item
          leftSection={<CopyPlus size={14} />}
          onClick={() => {
            onDuplicate(first.id);
          }}
        >
          {t("行を複製")}
        </Menu.Item>
      )}
      <Menu.Divider />
      <Menu.Item
        disabled={!isOrdered || previous === undefined}
        leftSection={<ArrowUp size={14} />}
        onClick={() => {
          moveBeyond(previous, "above");
        }}
      >
        {t("上へ")}
      </Menu.Item>
      <Menu.Item
        disabled={!isOrdered || next === undefined}
        leftSection={<ArrowDown size={14} />}
        onClick={() => {
          moveBeyond(next, "below");
        }}
      >
        {t("下へ")}
      </Menu.Item>
      <Menu.Divider />
      <Menu.Item color="red" leftSection={<Trash2 size={14} />} onClick={onRemove}>
        {ids.size === 1 ? t("行を削除") : t("{0}行を削除", ids.size)}
      </Menu.Item>
    </>
  );
}
