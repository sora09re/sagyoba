import { t } from "../../../../shared/lib/i18n";
import { Trash2 } from "lucide-react";
import type { ErDiagramAttribute } from "../../../../entities/er-diagram";
import { handleInlineInputKeyDown } from "../common/inline-input-keyboard";
import type { ErDiagramCanvasActions } from "./er-diagram-actions";

/** 読むための属性の行。 */
export function ErAttributeRow({ attribute }: { readonly attribute: ErDiagramAttribute }) {
  return (
    <div className="er-attribute-row" title={attribute.comment}>
      <span className="er-attribute-key">{attribute.key}</span>
      <span className="er-attribute-name">{attribute.name}</span>
      <span className="er-attribute-type">{attribute.type}</span>
      {attribute.nullable === true && <span className="er-attribute-null">NULL</span>}
    </div>
  );
}

/** 選んだエンティティの、書き換えられる属性の行。 */
export function ErAttributeFields({
  actions,
  attribute,
  entityId,
}: {
  readonly actions: ErDiagramCanvasActions;
  readonly attribute: ErDiagramAttribute;
  readonly entityId: string;
}) {
  const change = (input: Parameters<ErDiagramCanvasActions["onChangeAttribute"]>[2]) => {
    actions.onChangeAttribute(entityId, attribute.id, input);
  };

  return (
    <div className="er-attribute-row is-editing">
      <select
        aria-label={t("キー")}
        className="er-entity-field nodrag nopan"
        value={attribute.key ?? ""}
        onChange={(event) => {
          const key = attributeKeys.find((option) => option === event.currentTarget.value);
          change({ key });
        }}
      >
        <option value="">-</option>
        {attributeKeys.map((key) => (
          <option key={key} value={key}>
            {key}
          </option>
        ))}
      </select>
      <AttributeInput
        label={t("属性名")}
        value={attribute.name}
        onCommit={(name) => {
          change({ name });
        }}
      />
      <AttributeInput
        label={t("型")}
        value={attribute.type}
        onCommit={(type) => {
          change({ type });
        }}
      />
      <input
        aria-label={t("NULL 許可")}
        checked={attribute.nullable === true}
        className="nodrag nopan"
        title={t("NULL 許可")}
        type="checkbox"
        onChange={(event) => {
          change({ nullable: event.currentTarget.checked });
        }}
      />
      <button
        aria-label={t("属性を削除")}
        className="class-diagram-inline-action is-danger nodrag nopan"
        type="button"
        onClick={() => {
          actions.onRemoveAttribute(entityId, attribute.id);
        }}
      >
        <Trash2 size={12} />
      </button>
    </div>
  );
}

/** 名前と型は空にできないので、空にして離れたら元に戻す。 */
function AttributeInput({
  label,
  onCommit,
  value,
}: {
  readonly label: string;
  readonly onCommit: (value: string) => void;
  readonly value: string;
}) {
  return (
    <input
      aria-label={label}
      className="er-entity-field nodrag nopan"
      defaultValue={value}
      key={value}
      onBlur={(event) => {
        const next = event.currentTarget.value.trim();
        if (next === "") event.currentTarget.value = value;
        else if (next !== value) onCommit(next);
      }}
      onKeyDown={handleInlineInputKeyDown}
    />
  );
}

const attributeKeys = ["PK", "FK", "UK", "PK, FK", "PK, UK", "FK, UK", "PK, FK, UK"] as const;
