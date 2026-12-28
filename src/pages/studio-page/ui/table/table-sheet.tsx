import { Button } from "@mantine/core";
import type { Table, TableEdit } from "../../../../entities/table";
import { t } from "../../../../shared/lib/i18n";
import { useIsOverlay } from "../../model/studio-tools/use-panel-layout";
import type { HtmlAnswers } from "../html-document/use-html-answers";
import { OpenedRow } from "./opened-row";
import { SelectedRowsBar } from "./selected-rows-bar";
import { AddRowBar } from "./table-add-buttons";
import { TableGrid } from "./table-grid";
import { TableToolbar } from "./table-toolbar";
import { useTableSheet } from "./use-table-sheet";

type TableSheetProps = {
  readonly answers: HtmlAnswers;
  readonly label: string;
  readonly onAddColumn: (name: string) => void;
  readonly onEdit: (edit: TableEdit) => void;
  readonly table: Table;
};

/** 上の帯、表、開いた行の詳細。 */
export function TableSheet({ answers, label, onAddColumn, onEdit, table }: TableSheetProps) {
  const { columns, rows } = table;
  const sheet = useTableSheet({ answers, onEdit, table });
  const { addRow, checkboxes, columnActions, editing, isTinted, menu } = sheet;
  const { opened, setEditing, state } = sheet;
  const isOverlay = useIsOverlay();

  return (
    <>
      <TableToolbar
        columns={columns}
        hasAddButtons={isOverlay}
        rowCount={rows.length}
        state={state}
        onAddColumn={onAddColumn}
        onAddRow={addRow}
      />
      <div className="table-body">
        <div
          className="table-scroll"
          data-addable={!isOverlay}
          data-selecting={menu.selection.ids.size > 0}
        >
          <TableGrid
            checkboxes={checkboxes}
            columnActions={columnActions}
            editing={editing}
            isTinted={isTinted}
            label={label}
            menu={menu}
            openRowId={opened.row?.id}
            state={state}
            table={table}
            onAddColumn={isOverlay ? undefined : onAddColumn}
            onChangeEditing={setEditing}
            onEdit={onEdit}
            onOpenRow={opened.open}
          />
          {state.hiddenCount > 0 && (
            <Button className="table-more" variant="default" onClick={state.showMore}>
              {t("続きを表示（残り{0}件）", state.hiddenCount)}
            </Button>
          )}
          {!isOverlay && <AddRowBar onAdd={addRow} />}
        </div>
        {menu.selection.ids.size > 0 && <SelectedRowsBar {...menu} />}
        <OpenedRow checkboxes={checkboxes} columns={columns} opened={opened} />
      </div>
    </>
  );
}
