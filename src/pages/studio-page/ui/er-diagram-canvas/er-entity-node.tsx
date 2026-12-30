import { findActivePane } from "../../model/studio-tools/active-pane";
import { t } from "../../../../shared/lib/i18n";
import { Handle, Position, type NodeProps } from "@xyflow/react";
import { Plus } from "lucide-react";
import { handleInlineInputKeyDown } from "../../../../shared/lib/keyboard";
import { ErAttributeFields, ErAttributeRow } from "./er-attribute-rows";
import type { ErCanvasNode } from "./er-canvas-types";
import { byOrder } from "../../../../entities/flowchart";

/** 関係をつなぐ点。どの辺からでも引けるよう、4辺に置く。線の向きは箱の位置から決め直す。 */
const handleSides = [
  { id: "top", position: Position.Top },
  { id: "right", position: Position.Right },
  { id: "bottom", position: Position.Bottom },
  { id: "left", position: Position.Left },
] as const;

/**
 * エンティティの箱。主に選んでいるものは、その場で名前と属性を書き換えられる（入力欄の上ではドラッグしない）。
 * ダブルクリックすると、選んで名前の入力欄に移る。
 */
export function ErEntityNode({ data, dragging, id, selected }: NodeProps<ErCanvasNode>) {
  const { actions, entity, isEditing } = data;
  const attributes = entity.attributes.toSorted(byOrder);
  const classNames = ["er-entity-node", selected && "is-selected", dragging && "is-dragging"];

  return (
    <div
      className={classNames.filter(Boolean).join(" ")}
      data-er-entity-id={id}
      onDoubleClick={() => {
        focusEntityName(id);
      }}
    >
      {handleSides.map((side) => (
        <Handle
          key={side.id}
          className="class-handle"
          id={side.id}
          position={side.position}
          type="source"
        />
      ))}
      <header className="er-entity-header">
        {isEditing ? (
          <>
            <input
              aria-label={t("エンティティ名")}
              className="er-entity-field er-entity-name-input nodrag nopan"
              defaultValue={entity.name}
              key={entity.name}
              onBlur={(event) => {
                const name = event.currentTarget.value.trim();
                if (name === "") event.currentTarget.value = entity.name;
                else if (name !== entity.name) actions.onRenameEntity(id, name);
              }}
              onKeyDown={handleInlineInputKeyDown}
            />
            <button
              aria-label={t("属性を追加")}
              className="class-diagram-inline-action nodrag nopan"
              title={t("属性を追加")}
              type="button"
              onClick={() => {
                actions.onAddAttribute(id);
              }}
            >
              <Plus size={15} />
            </button>
          </>
        ) : (
          <strong className="er-entity-name">{entity.name}</strong>
        )}
      </header>
      {attributes.map((attribute) =>
        isEditing ? (
          <ErAttributeFields
            key={attribute.id}
            actions={actions}
            attribute={attribute}
            entityId={id}
          />
        ) : (
          <ErAttributeRow key={attribute.id} attribute={attribute} />
        ),
      )}
    </div>
  );
}

/** 選んだあと、入力欄が出てから名前の入力欄に移る。 */
function focusEntityName(entityId: string) {
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      const input = findActivePane()
        .querySelector(`[data-er-entity-id="${CSS.escape(entityId)}"]`)
        ?.querySelector<HTMLInputElement>(".er-entity-name-input");
      // 属性の欄をダブルクリックして文字を選んでいるときは、移らない。
      if (input?.parentElement?.parentElement?.contains(document.activeElement) === true) return;
      input?.focus();
      input?.select();
    });
  });
}
