import { Button, Switch } from "@mantine/core";
import { ArrowDownAZ, ArrowDownZA, ArrowLeft, ArrowRight, Pencil, Trash2 } from "lucide-react";
import { useState } from "react";
import type { TableColumn } from "../../../../entities/table";
import { t } from "../../../../shared/lib/i18n";
import { TitleInput } from "../../../../shared/ui/editable-title";
import { ColumnFilter } from "./column-filter";
import type { TableSort } from "./table-rows";
import type { ColumnLook } from "./use-column-looks";

export type ColumnActions = {
  readonly onFilter: (columnId: string, values: ReadonlySet<string>) => void;
  readonly onLook: (look: ColumnLook, columnName: string, isOn: boolean) => void;
  readonly onMove: (columnId: string, toIndex: number) => void;
  readonly onRemove: (columnId: string) => void;
  readonly onRename: (columnId: string, name: string) => void;
  readonly onSort: (sort: TableSort | undefined) => void;
};

export type ColumnMenuProps = {
  readonly actions: ColumnActions;
  readonly column: TableColumn;
  readonly columnCount: number;
  /** 絞り込みに選んだ値。 */
  readonly filter: ReadonlySet<string> | undefined;
  /** 左から数えた、0から始まる番号。1列目は行の名前になる。 */
  readonly index: number;
  readonly isCheckbox: boolean;
  readonly isTinted: boolean;
  readonly onClose: () => void;
  /** この列で並べているときの向き。 */
  readonly sort: TableSort | undefined;
  readonly values: readonly string[];
};

const look = { color: "gray", fullWidth: true, justify: "start", size: "compact-sm" } as const;

/** もう一度押すと、ファイルの順に戻す。 */
function SortButtons({
  onSort,
  sort,
}: Pick<ColumnMenuProps, "sort"> & {
  readonly onSort: (isDescending: boolean | undefined) => void;
}) {
  return [false, true].map((isDescending) => {
    const isPressed = sort?.isDescending === isDescending;
    const Icon = isDescending ? ArrowDownZA : ArrowDownAZ;
    return (
      <Button
        {...look}
        key={String(isDescending)}
        aria-pressed={isPressed}
        leftSection={<Icon size={14} />}
        variant={isPressed ? "light" : "subtle"}
        onClick={() => {
          onSort(isPressed ? undefined : isDescending);
        }}
      >
        {isDescending ? t("降順で並べる") : t("昇順で並べる")}
      </Button>
    );
  });
}

/** 列の名前から開くメニューの中身。 */
export function ColumnMenu(props: ColumnMenuProps) {
  const { actions, column, onClose } = props;
  const [isRenaming, setIsRenaming] = useState(false);
  if (isRenaming) {
    return (
      <TitleInput
        label={t("列の名前")}
        title={column.name}
        onClose={onClose}
        onRename={(next) => {
          actions.onRename(column.id, next);
        }}
      />
    );
  }
  return (
    <ColumnMenuItems
      {...props}
      onRename={() => {
        setIsRenaming(true);
      }}
    />
  );
}

function ColumnMenuItems({
  actions,
  column: { id, name },
  columnCount,
  filter,
  index,
  isCheckbox,
  isTinted,
  onClose,
  onRename,
  sort,
  values,
}: ColumnMenuProps & { readonly onRename: () => void }) {
  return (
    <>
      <SortButtons
        sort={sort}
        onSort={(isDescending) => {
          actions.onSort(isDescending === undefined ? undefined : { columnId: id, isDescending });
          onClose();
        }}
      />
      <LookSwitches
        isCheckbox={isCheckbox}
        isRowName={index === 0}
        isTinted={isTinted}
        onLook={(kind, isOn) => {
          actions.onLook(kind, name, isOn);
        }}
      />
      <ColumnFilter
        filter={filter}
        isCheckbox={isCheckbox}
        values={values}
        onChange={(next) => {
          actions.onFilter(id, next);
        }}
      />
      {index > 0 && (
        <MoveButtons
          columnCount={columnCount}
          index={index}
          onMove={(toIndex) => {
            onClose();
            actions.onMove(id, toIndex);
          }}
        />
      )}
      <Button {...look} leftSection={<Pencil size={14} />} variant="subtle" onClick={onRename}>
        {t("名前を変える")}
      </Button>
      <Button
        {...look}
        color="red"
        leftSection={<Trash2 size={14} />}
        variant="subtle"
        onClick={() => {
          onClose();
          actions.onRemove(id);
        }}
      >
        {t("列を削除")}
      </Button>
    </>
  );
}

/** ドラッグを使えないスマホやキーボードでも、列を動かせるようにする。 */
function MoveButtons({
  columnCount,
  index,
  onMove,
}: Pick<ColumnMenuProps, "columnCount" | "index"> & {
  readonly onMove: (toIndex: number) => void;
}) {
  return (
    <div className="table-column-move">
      <Button
        {...look}
        disabled={index === 1}
        leftSection={<ArrowLeft size={14} />}
        variant="subtle"
        onClick={() => {
          onMove(index - 1);
        }}
      >
        {t("左へ")}
      </Button>
      <Button
        {...look}
        disabled={index === columnCount - 1}
        leftSection={<ArrowRight size={14} />}
        variant="subtle"
        onClick={() => {
          onMove(index + 1);
        }}
      >
        {t("右へ")}
      </Button>
    </div>
  );
}

function LookSwitches({
  isCheckbox,
  isRowName,
  isTinted,
  onLook,
}: Pick<ColumnMenuProps, "isCheckbox" | "isTinted"> & {
  readonly isRowName: boolean;
  readonly onLook: (look: ColumnLook, isOn: boolean) => void;
}) {
  return (
    <>
      {!isRowName && (
        <LookSwitch
          isOn={isCheckbox}
          label={t("チェックボックスで表示")}
          onChange={(isOn) => {
            onLook("checkbox", isOn);
          }}
        />
      )}
      {!isCheckbox && (
        <LookSwitch
          isOn={isTinted}
          label={t("値に色を付ける")}
          onChange={(isOn) => {
            onLook("tint", isOn);
          }}
        />
      )}
    </>
  );
}

function LookSwitch({
  isOn,
  label,
  onChange,
}: {
  readonly isOn: boolean;
  readonly label: string;
  readonly onChange: (isOn: boolean) => void;
}) {
  return (
    <Switch
      checked={isOn}
      className="table-column-look"
      label={label}
      size="xs"
      onChange={(event) => {
        onChange(event.currentTarget.checked);
      }}
    />
  );
}
