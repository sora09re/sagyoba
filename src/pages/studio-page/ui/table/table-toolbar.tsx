import { Button, TextInput } from "@mantine/core";
import { FilterX, Plus, Search } from "lucide-react";
import { useState } from "react";
import type { TableColumn } from "../../../../entities/table";
import { t } from "../../../../shared/lib/i18n";
import { TitleInput } from "../../../../shared/ui/editable-title";
import { CopyMarkdownTable } from "./copy-markdown-table";
import type { TableState } from "./use-table-state";

type TableToolbarProps = {
  readonly columns: readonly TableColumn[];
  /** 行と列を足すボタンも並べるか。広い画面では、表の中に置く。 */
  readonly hasAddButtons: boolean;
  readonly onAddColumn: (name: string) => void;
  readonly onAddRow: () => void;
  readonly rowCount: number;
  readonly state: TableState;
};

/** 表の上の帯。検索とコピー。スマホでは、行や列を足すボタンも並べる。 */
export function TableToolbar({
  columns,
  hasAddButtons,
  onAddColumn,
  onAddRow,
  rowCount,
  state,
}: TableToolbarProps) {
  const { isNarrowed, matched, query, setQuery, showAll } = state;
  const look = { color: "gray", size: "compact-sm", variant: "subtle" } as const;
  return (
    <div className="table-toolbar">
      <TextInput
        aria-label={t("表の中を検索")}
        leftSection={<Search size={14} />}
        placeholder={t("表の中を検索")}
        size="xs"
        value={query}
        onChange={(event) => {
          setQuery(event.currentTarget.value);
        }}
      />
      {hasAddButtons && (
        <>
          <Button {...look} leftSection={<Plus size={14} />} onClick={onAddRow}>
            {t("行を追加")}
          </Button>
          <NewColumn onAdd={onAddColumn} />
        </>
      )}
      <CopyMarkdownTable table={{ columns, rows: matched }} />
      <span aria-live="polite" className="table-count">
        {isNarrowed ? t("{0}件 / 全{1}件", matched.length, rowCount) : t("全{0}件", rowCount)}
      </span>
      {isNarrowed && (
        <Button {...look} leftSection={<FilterX size={14} />} onClick={showAll}>
          {t("すべての行を表示")}
        </Button>
      )}
    </div>
  );
}

export function NewColumn({ onAdd }: { readonly onAdd: (name: string) => void }) {
  const [isAdding, setIsAdding] = useState(false);
  return isAdding ? (
    <TitleInput
      label={t("列の名前")}
      title=""
      onClose={() => {
        setIsAdding(false);
      }}
      onRename={onAdd}
    />
  ) : (
    <Button
      color="gray"
      leftSection={<Plus size={14} />}
      size="compact-sm"
      variant="subtle"
      onClick={() => {
        setIsAdding(true);
      }}
    >
      {t("列を追加")}
    </Button>
  );
}
