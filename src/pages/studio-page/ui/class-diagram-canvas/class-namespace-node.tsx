import type { NodeProps } from "@xyflow/react";
import { t } from "../../../../shared/lib/i18n";
import { handleInlineInputKeyDown } from "../common/inline-input-keyboard";
import type { ClassNamespaceNode as ClassNamespaceNodeType } from "./class-canvas-types";

/**
 * クラスを囲む枠。枠の中はクリックを受け取らず、左上の名前だけで選ぶ。
 * 名前をドラッグすると中のクラスごと動き、ダブルクリックすると名前を書き換えられる。
 */
export function ClassNamespaceNode({ data, id }: NodeProps<ClassNamespaceNodeType>) {
  const { actions, editable, isEditing, namespace, onChangeEditing } = data;

  return (
    <div className={toClassName(data)} data-class-namespace-id={id}>
      {isEditing ? (
        <input
          ref={focusInput}
          aria-label={t("枠の名前")}
          className="class-namespace-label is-editing nodrag nopan"
          defaultValue={namespace.name}
          onBlur={(event) => {
            const name = event.currentTarget.value.trim();
            onChangeEditing();
            if (name !== "" && name !== namespace.name) actions.onRenameNamespace(id, name);
          }}
          onKeyDown={handleInlineInputKeyDown}
        />
      ) : (
        <button
          aria-label={t("枠「{0}」", namespace.name)}
          aria-pressed={data.isSelected}
          className="class-namespace-label nopan"
          type="button"
          onDoubleClick={() => {
            if (editable) onChangeEditing(id);
          }}
        >
          {namespace.name}
        </button>
      )}
    </div>
  );
}

function focusInput(input: HTMLInputElement | null) {
  // 作ったばかりの枠は、React Flow が描き終えるまでフォーカスを移せない。
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      input?.focus();
      input?.select();
    });
  });
}

function toClassName({ isDropTarget, isSelected }: ClassNamespaceNodeType["data"]): string {
  return [
    "class-namespace",
    ...(isSelected ? ["is-selected"] : []),
    ...(isDropTarget ? ["is-drop-target"] : []),
  ].join(" ");
}
