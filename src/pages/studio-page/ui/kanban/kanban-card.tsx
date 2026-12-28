import { ActionIcon, Checkbox, Menu } from "@mantine/core";
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ChevronsDownUp,
  ChevronsUpDown,
  Ellipsis,
  MessageSquarePlus,
  Pencil,
  Trash2,
} from "lucide-react";
import { use, useState } from "react";
import { t } from "../../../../shared/lib/i18n";
import {
  changeKanbanCard,
  checkKanbanCard,
  removeKanbanCard,
  type KanbanCard,
  type KanbanEdit,
} from "../../../../entities/kanban";
import { CardPinsContext, CommentOnElementContext } from "../../../../shared/ui/comment-ports";
import { MarkdownPreview } from "../../../../shared/ui/markdown-preview";
import { CardTextForm } from "./card-text-form";
import type { CardDrag } from "./use-card-drag";
import { useCardOpening } from "./use-card-opening";

type Move = (() => void) | undefined;
/** そちらへ動かせないときは undefined。 */
type CardMoves = Readonly<Record<"down" | "next" | "previous" | "up", Move>>;

type KanbanCardViewProps = {
  readonly card: KanbanCard;
  readonly drag: CardDrag;
  readonly isDropBefore: boolean;
  readonly moves: CardMoves;
  readonly onEdit: (edit: KanbanEdit) => void;
  readonly onOpenFile: (name: string) => boolean;
};

/** カンバンのカード。押すと全文を見せ、ダブルクリックで文を変えられる。 */
export function KanbanCardView({
  card: { id, isDone, note, title },
  drag,
  isDropBefore,
  moves,
  onEdit,
  onOpenFile,
}: KanbanCardViewProps) {
  const [isEditing, setIsEditing] = useState(false);
  const { cardRef, isOpen, toggle } = useCardOpening();
  const pins = use(CardPinsContext)?.(id);
  if (isEditing) {
    return (
      <li>
        <CardTextForm
          submitLabel={t("保存")}
          text={note === "" ? title : `${title}\n${note}`}
          onClose={() => {
            setIsEditing(false);
          }}
          onSubmit={(text) => {
            onEdit(changeKanbanCard(id, text));
          }}
        />
      </li>
    );
  }
  return (
    <li>
      <div
        ref={cardRef}
        className="kanban-card"
        data-card-id={id}
        data-done={isDone === true}
        data-dragged={drag.draggedId === id}
        data-drop-before={isDropBefore}
        data-open={isOpen}
        role="presentation"
        {...drag.toCardProps(id, title)}
        onClick={({ detail, target }) => {
          // ダブルクリックの2回目では、閉じ直さない。
          if (detail === 1 && isOnText(target)) toggle();
        }}
        onDoubleClick={({ target }) => {
          if (isOnText(target)) setIsEditing(true);
        }}
      >
        {isDone !== undefined && (
          <Checkbox
            aria-label={t("「{0}」を完了にする", title)}
            checked={isDone}
            size="xs"
            onChange={(event) => {
              onEdit(checkKanbanCard(id, event.currentTarget.checked));
            }}
          />
        )}
        <div className="kanban-card-text">
          <CardBody note={note} title={title} onOpenFile={onOpenFile} />
          {pins !== undefined && <div className="kanban-card-pins">{pins}</div>}
        </div>
        <CommentButton id={id} title={title} />
        <CardMenu
          isOpen={isOpen}
          moves={moves}
          title={title}
          onRemove={() => {
            onEdit(removeKanbanCard(id));
          }}
          onStartEditing={() => {
            setIsEditing(true);
          }}
          onToggle={toggle}
        />
      </div>
    </li>
  );
}

/** 閉じたカードでは、入りきらない文を隠す所。コメントの印は、隠れないようこの外に置く。 */
function CardBody({
  note,
  onOpenFile,
  title,
}: Pick<KanbanCard, "note" | "title"> & Pick<KanbanCardViewProps, "onOpenFile">) {
  return (
    <div className="kanban-card-body">
      <MarkdownPreview text={title} onOpenFile={onOpenFile} />
      {note !== "" && (
        <div className="kanban-card-note">
          <MarkdownPreview text={note} onOpenFile={onOpenFile} />
        </div>
      )}
    </div>
  );
}

/** カードの中のボタンやリンクではない所。メニューの項目は、React ではカードの中にあるが、画面では外にある。 */
function isOnText(target: EventTarget): boolean {
  return (
    target instanceof Element &&
    target.closest("button, input, a, label") === null &&
    target.closest(".kanban-card") !== null
  );
}

/** 下のカードやボタンに重ならないよう、図のように外には浮かべず、カードの中に置く。 */
function CommentButton({ id, title }: { readonly id: string; readonly title: string }) {
  const startComment = use(CommentOnElementContext);
  return (
    startComment !== undefined && (
      <ActionIcon
        aria-label={t("「{0}」にコメントする", title)}
        color="gray"
        size="sm"
        title={t("コメント")}
        variant="subtle"
        onClick={() => {
          startComment(id);
        }}
      >
        <MessageSquarePlus size={14} />
      </ActionIcon>
    )
  );
}

/** ドラッグを使えないスマホやキーボードでも、カードを動かせるようにする。 */
function CardMenu({
  isOpen,
  moves,
  onRemove,
  onStartEditing,
  onToggle,
  title,
}: {
  readonly isOpen: boolean;
  readonly moves: CardMoves;
  readonly onRemove: () => void;
  readonly onStartEditing: () => void;
  readonly onToggle: () => void;
  readonly title: string;
}) {
  return (
    // 選んだあとは、開いた欄や動かしたカードへフォーカスを移すので、ボタンへは戻さない。
    <Menu position="bottom-end" returnFocus={false} shadow="md">
      <Menu.Target>
        <ActionIcon
          aria-label={t("「{0}」の操作", title)}
          className="kanban-card-menu"
          color="gray"
          size="sm"
          variant="subtle"
        >
          <Ellipsis size={16} />
        </ActionIcon>
      </Menu.Target>
      <Menu.Dropdown>
        <Menu.Item
          leftSection={isOpen ? <ChevronsDownUp size={14} /> : <ChevronsUpDown size={14} />}
          onClick={onToggle}
        >
          {isOpen ? t("たたむ") : t("全文を表示")}
        </Menu.Item>
        <Menu.Item leftSection={<Pencil size={14} />} onClick={onStartEditing}>
          {t("編集")}
        </Menu.Item>
        <Menu.Divider />
        <MoveItem Icon={ArrowUp} label={t("上へ")} onMove={moves.up} />
        <MoveItem Icon={ArrowDown} label={t("下へ")} onMove={moves.down} />
        <MoveItem Icon={ArrowLeft} label={t("前の列へ")} onMove={moves.previous} />
        <MoveItem Icon={ArrowRight} label={t("次の列へ")} onMove={moves.next} />
        <Menu.Divider />
        <Menu.Item color="red" leftSection={<Trash2 size={14} />} onClick={onRemove}>
          {t("削除")}
        </Menu.Item>
      </Menu.Dropdown>
    </Menu>
  );
}

function MoveItem({
  Icon,
  label,
  onMove,
}: {
  readonly Icon: typeof ArrowUp;
  readonly label: string;
  readonly onMove: Move;
}) {
  return (
    <Menu.Item disabled={onMove === undefined} leftSection={<Icon size={14} />} onClick={onMove}>
      {label}
    </Menu.Item>
  );
}
