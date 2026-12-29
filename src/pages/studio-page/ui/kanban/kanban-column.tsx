import { ActionIcon, Button, Menu } from "@mantine/core";
import { ArrowLeft, ArrowRight, Ellipsis, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { t } from "../../../../shared/lib/i18n";
import {
  addKanbanCard,
  moveKanbanCard,
  removeKanbanColumn,
  renameKanbanColumn,
  type KanbanColumn,
  type KanbanEdit,
} from "../../../../entities/kanban";
import { EditableTitle } from "../../../../shared/ui/editable-title";
import { CardTextForm } from "./card-text-form";
import { KanbanCardView } from "./kanban-card";
import type { CardDrag } from "./use-card-drag";
import type { ColumnDrag } from "../../../../shared/lib/pointer";

type KanbanColumnViewProps = {
  readonly column: KanbanColumn;
  readonly columnCount: number;
  readonly columnDrag: ColumnDrag;
  readonly drag: CardDrag;
  readonly index: number;
  readonly onEdit: (edit: KanbanEdit) => void;
  /** メニューからカードを動かす。動かした後も、そのカードにフォーカスを残す。 */
  readonly onMoveByMenu: (cardId: string, edit: KanbanEdit) => void;
  /** メニューから列を動かす。動かした後も、その列にフォーカスを残す。 */
  readonly onMoveColumnByMenu: (toIndex: number) => void;
  readonly onOpenFile: (name: string) => boolean;
};

/** カンバンの列。 */
export function KanbanColumnView({
  column,
  columnCount,
  columnDrag,
  drag,
  index,
  onEdit,
  onMoveByMenu,
  onMoveColumnByMenu,
  onOpenFile,
}: KanbanColumnViewProps) {
  const { cards } = column;
  const place = drag.place?.columnIndex === index ? drag.place : undefined;

  return (
    <section
      aria-label={column.title}
      className="kanban-column"
      data-column-index={index}
      data-dragged={columnDrag.draggedIndex === index}
      data-drop={place !== undefined}
      data-drop-side={columnDrag.toDropSide(index, columnCount)}
      {...drag.toColumnProps(index)}
    >
      <ColumnHeader
        column={column}
        columnCount={columnCount}
        columnDrag={columnDrag}
        index={index}
        onEdit={onEdit}
        onMoveColumnByMenu={onMoveColumnByMenu}
      />
      <ul
        className="kanban-cards"
        data-drop-end={place !== undefined && place.beforeId === undefined}
      >
        {cards.map((card, cardIndex) => {
          const move = (columnIndex: number, beforeId?: string) => () => {
            onMoveByMenu(card.id, moveKanbanCard(card.id, columnIndex, beforeId));
          };
          return (
            <KanbanCardView
              key={card.id}
              card={card}
              drag={drag}
              isDropBefore={place?.beforeId === card.id}
              moves={{
                down:
                  cardIndex < cards.length - 1
                    ? move(index, cards.at(cardIndex + 2)?.id)
                    : undefined,
                next: index < columnCount - 1 ? move(index + 1) : undefined,
                previous: index > 0 ? move(index - 1) : undefined,
                up: cardIndex > 0 ? move(index, cards[cardIndex - 1].id) : undefined,
              }}
              onEdit={onEdit}
              onOpenFile={onOpenFile}
            />
          );
        })}
      </ul>
      <NewCard
        columnTitle={column.title}
        onAdd={(text) => {
          onEdit(addKanbanCard(index, text));
        }}
      />
    </section>
  );
}

function ColumnHeader({
  column: { cards, isEmpty, title },
  columnCount,
  columnDrag,
  index,
  onEdit,
  onMoveColumnByMenu,
}: Pick<
  KanbanColumnViewProps,
  "column" | "columnCount" | "columnDrag" | "index" | "onEdit" | "onMoveColumnByMenu"
>) {
  return (
    <header className="kanban-column-header" {...columnDrag.toHeaderProps(index, title)}>
      <h3>
        <EditableTitle
          title={title}
          onRename={(next) => {
            onEdit(renameKanbanColumn(index, next));
          }}
        />
      </h3>
      {isEmpty ? (
        <ActionIcon
          aria-label={t("列「{0}」を削除", title)}
          color="gray"
          size="sm"
          title={t("列を削除")}
          variant="subtle"
          onClick={() => {
            onEdit(removeKanbanColumn(index));
          }}
        >
          <Trash2 size={14} />
        </ActionIcon>
      ) : (
        <span className="kanban-column-count">{cards.length}</span>
      )}
      <ColumnMenu
        columnCount={columnCount}
        index={index}
        title={title}
        onMove={onMoveColumnByMenu}
      />
    </header>
  );
}

/** ドラッグを使えないスマホやキーボードでも、列を動かせるようにする。 */
function ColumnMenu({
  columnCount,
  index,
  onMove,
  title,
}: {
  readonly columnCount: number;
  readonly index: number;
  readonly onMove: (toIndex: number) => void;
  readonly title: string;
}) {
  return (
    // 選んだあとは、動かした列へフォーカスを移すので、ボタンへは戻さない。
    <Menu position="bottom-end" returnFocus={false} shadow="md">
      <Menu.Target>
        <ActionIcon
          aria-label={t("列「{0}」の操作", title)}
          className="kanban-column-menu"
          color="gray"
          size="sm"
          variant="subtle"
        >
          <Ellipsis size={16} />
        </ActionIcon>
      </Menu.Target>
      <Menu.Dropdown>
        <Menu.Item
          disabled={index === 0}
          leftSection={<ArrowLeft size={14} />}
          onClick={() => {
            onMove(index - 1);
          }}
        >
          {t("左へ")}
        </Menu.Item>
        <Menu.Item
          disabled={index === columnCount - 1}
          leftSection={<ArrowRight size={14} />}
          onClick={() => {
            onMove(index + 1);
          }}
        >
          {t("右へ")}
        </Menu.Item>
      </Menu.Dropdown>
    </Menu>
  );
}

function NewCard({
  columnTitle,
  onAdd,
}: {
  readonly columnTitle: string;
  readonly onAdd: (text: string) => void;
}) {
  const [isAdding, setIsAdding] = useState(false);
  return isAdding ? (
    <CardTextForm
      submitLabel={t("追加")}
      text=""
      onClose={() => {
        setIsAdding(false);
      }}
      onSubmit={onAdd}
    />
  ) : (
    <Button
      aria-label={t("「{0}」にカードを追加", columnTitle)}
      color="gray"
      justify="start"
      leftSection={<Plus size={14} />}
      size="compact-sm"
      variant="subtle"
      onClick={() => {
        setIsAdding(true);
      }}
    >
      {t("カードを追加")}
    </Button>
  );
}
