import { Button, Popover } from "@mantine/core";
import { Plus } from "lucide-react";
import { useState } from "react";
import { t } from "../../../../shared/lib/i18n";
import { TitleInput } from "../../../../shared/ui/editable-title";

/** 最後の行の下に置くボタン。長い表でも押せるように、表の下端に残す。 */
export function AddRowBar({ onAdd }: { readonly onAdd: () => void }) {
  return (
    <div className="table-add-row">
      <Button
        color="gray"
        leftSection={<Plus size={14} />}
        size="compact-sm"
        variant="subtle"
        onClick={onAdd}
      >
        {t("行を追加")}
      </Button>
    </div>
  );
}

type AddColumnCellProps = {
  readonly columnCount: number;
  readonly onAdd: (name: string) => void;
};

/** 最後の列の名前の右に置くボタン。名前は、列の幅を動かさないように、重ねた欄に書く。 */
export function AddColumnCell({ columnCount, onAdd }: AddColumnCellProps) {
  const [isOpen, setIsOpen] = useState(false);
  /** 列を足した後の、列の数。届いたら、右の外にはみ出した列が見える所まで送る。 */
  const [addedCount, setAddedCount] = useState<number>();

  return (
    <th
      ref={columnCount === addedCount ? scrollToCell : undefined}
      aria-label={t("列を追加")}
      className="table-add-column"
      scope="col"
    >
      <Popover
        opened={isOpen}
        position="bottom-start"
        shadow="md"
        transitionProps={{ duration: 0 }}
        trapFocus
        width={240}
        onChange={setIsOpen}
      >
        <Popover.Target>
          <button
            aria-label={t("列を追加")}
            title={t("列を追加")}
            type="button"
            onClick={() => {
              setIsOpen(!isOpen);
            }}
          >
            <Plus aria-hidden="true" size={16} />
          </button>
        </Popover.Target>
        <Popover.Dropdown className="table-column-menu">
          <TitleInput
            label={t("列の名前")}
            title=""
            onClose={() => {
              setIsOpen(false);
            }}
            onRename={(name) => {
              setAddedCount(columnCount + 1);
              onAdd(name);
            }}
          />
        </Popover.Dropdown>
      </Popover>
    </th>
  );
}

function scrollToCell(cell: HTMLTableCellElement | null): void {
  cell?.scrollIntoView({ block: "nearest", inline: "nearest" });
}
