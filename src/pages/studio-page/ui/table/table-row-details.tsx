import { ActionIcon, Button, Checkbox, Textarea } from "@mantine/core";
import { MessageSquarePlus, Trash2, X } from "lucide-react";
import { use, useState } from "react";
import { readChecked, type TableColumn, type TableRow } from "../../../../entities/table";
import { t } from "../../../../shared/lib/i18n";
import { FileLinkList } from "../comments/file-link-list";
import { CommentOnElementContext } from "../comments/start-comment-context";
import { useFileLinks } from "../comments/use-file-links";
import { isTypingKey } from "../../../../shared/lib/keyboard";

type TableRowDetailsProps = {
  /** チェックボックスで出す列の ID。 */
  readonly checkboxes: ReadonlySet<string>;
  readonly columns: readonly TableColumn[];
  readonly onChange: (columnId: string, text: string) => void;
  readonly onCheck: (columnId: string, isChecked: boolean) => void;
  readonly onClose: () => void;
  readonly onRemove: () => void;
  readonly row: TableRow;
};

/** 開いた行。全部の列を縦に並べて、長い文も読み書きできるようにする。 */
export function TableRowDetails({
  checkboxes,
  columns,
  onChange,
  onCheck,
  onClose,
  onRemove,
  row: { cells, id, number, writtenName },
}: TableRowDetailsProps) {
  const startComment = use(CommentOnElementContext);
  return (
    <dialog
      open
      aria-label={t("{0}行目の詳細", number)}
      className="table-details"
      onKeyDown={(event) => {
        if (event.key !== "Escape" || isTypingKey(event.nativeEvent)) return;
        event.stopPropagation();
        // 書きかけの文を決めてから閉じる。
        if (event.target instanceof HTMLElement) event.target.blur();
        onClose();
      }}
    >
      <header>
        <span>{t("{0}行目", number)}</span>
        {startComment !== undefined && writtenName !== "" && (
          <Button
            color="gray"
            leftSection={<MessageSquarePlus size={14} />}
            size="compact-sm"
            variant="subtle"
            onClick={() => {
              startComment(id);
            }}
          >
            {t("コメント")}
          </Button>
        )}
        <ActionIcon
          ref={focusWhenShown}
          aria-label={t("詳細を閉じる")}
          color="gray"
          variant="subtle"
          onClick={onClose}
        >
          <X size={16} />
        </ActionIcon>
      </header>
      {columns.map((column, index) => (
        <DetailField
          key={column.id}
          isCheckbox={checkboxes.has(column.id)}
          name={column.name}
          text={cells[index]}
          onCheck={(isChecked) => {
            onCheck(column.id, isChecked);
          }}
          onCommit={(text) => {
            onChange(column.id, text);
          }}
        />
      ))}
      <Button
        color="red"
        leftSection={<Trash2 size={14} />}
        size="compact-sm"
        variant="subtle"
        onClick={onRemove}
      >
        {t("行を削除")}
      </Button>
    </dialog>
  );
}

/** 書いているあいだは書きかけの文を、それ以外ではファイルの値を出す。 */
function DetailField({
  isCheckbox,
  name,
  onCheck,
  onCommit,
  text,
}: {
  readonly isCheckbox: boolean;
  readonly name: string;
  readonly onCheck: (isChecked: boolean) => void;
  readonly onCommit: (text: string) => void;
  readonly text: string;
}) {
  const [draft, setDraft] = useState<string>();
  const links = useFileLinks(setDraft);
  const isChecked = isCheckbox ? readChecked(text) : undefined;
  if (isChecked !== undefined && draft === undefined) {
    return (
      <Checkbox
        checked={isChecked}
        label={name}
        onChange={(event) => {
          onCheck(event.currentTarget.checked);
        }}
      />
    );
  }
  return (
    <FileLinkList links={links}>
      <Textarea
        autosize
        label={name}
        minRows={1}
        value={draft ?? text}
        onBlur={() => {
          if (draft !== undefined && draft !== text) onCommit(draft);
          setDraft(undefined);
          links.close();
        }}
        onChange={(event) => {
          setDraft(event.currentTarget.value);
          links.read(event.currentTarget);
        }}
        onKeyDown={(event) => {
          links.handleKey(event);
        }}
      />
    </FileLinkList>
  );
}

function focusWhenShown(button: HTMLButtonElement | null): void {
  button?.focus();
}
