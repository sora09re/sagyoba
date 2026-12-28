import type { NodeProps } from "@xyflow/react";
import { Trash2 } from "lucide-react";
import { useEffect, useRef, type KeyboardEvent, type SyntheticEvent } from "react";
import { t } from "../../../../shared/lib/i18n";
import type { ClassNoteNode as ClassNoteNodeType } from "./class-canvas-types";
import { ClassHandles } from "./class-handles";
import { isTypingKey } from "../../../../shared/lib/keyboard";

/** 付箋。ダブルクリックすると、その場で文を書き換えられる。選んでいるあいだは、角に消すボタンを出す。 */
export function ClassNoteNode({ data, dragging, id, selected }: NodeProps<ClassNoteNodeType>) {
  const { actions, editable, isEditing, note, onChangeEditing, onRemove } = data;
  const className = [
    "class-note",
    ...(selected ? ["is-selected"] : []),
    ...(dragging ? ["is-dragging"] : []),
  ].join(" ");

  return (
    <div
      className={className}
      data-class-note-id={id}
      onDoubleClick={() => {
        if (editable) onChangeEditing(id);
      }}
    >
      <ClassHandles editable={editable} />
      {isEditing ? (
        <NoteTextInput
          text={note.text}
          onFinish={(text) => {
            onChangeEditing();
            if (text.trim() !== "" && text !== note.text) actions.onChangeNote(id, { text });
          }}
        />
      ) : (
        <p className="class-note-text">{note.text}</p>
      )}
      {editable && (selected || isEditing) && (
        <button
          aria-label={t("付箋を削除")}
          className="flow-edge-delete class-note-delete nodrag nopan"
          type="button"
          onClick={(event) => {
            event.stopPropagation();
            onRemove(id);
          }}
          onDoubleClick={stopEvent}
          // 文の入力欄からフォーカスを移さない。移すと、書きかけの文を保存してから消すことになる。
          onMouseDown={(event) => {
            event.preventDefault();
          }}
        >
          <Trash2 size={14} />
        </button>
      )}
    </div>
  );
}

function stopEvent(event: SyntheticEvent) {
  event.stopPropagation();
}

/** 付箋の文の入力欄。Enter で改行し、欄の外を押すか ⌘/Ctrl+Enter で決める。Esc で元に戻す。 */
function NoteTextInput({
  onFinish,
  text,
}: {
  readonly onFinish: (text: string) => void;
  readonly text: string;
}) {
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    // 作ったばかりの付箋は、React Flow が大きさを測り終えるまで見えず、フォーカスを移せない。
    const frame = requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        inputRef.current?.focus();
        inputRef.current?.select();
      });
    });
    return () => {
      cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <textarea
      ref={inputRef}
      aria-label={t("付箋の文")}
      className="class-note-input nodrag nopan nowheel"
      defaultValue={text}
      rows={Math.max(2, text.split("\n").length)}
      onBlur={(event) => {
        onFinish(event.currentTarget.value);
      }}
      onKeyDown={handleNoteKeyDown}
    />
  );
}

function handleNoteKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
  if (isTypingKey(event.nativeEvent)) return;
  const isCommit = event.key === "Enter" && (event.metaKey || event.ctrlKey);
  if (event.key === "Escape") event.currentTarget.value = event.currentTarget.defaultValue;
  if (isCommit || event.key === "Escape") event.currentTarget.blur();
}
