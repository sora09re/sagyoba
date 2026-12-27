import { t } from "../../../../shared/lib/i18n";
import { handleInlineInputKeyDown } from "../common/inline-input-keyboard";
import { Plus, Trash2 } from "lucide-react";
import { byOrder } from "../../../../shared/lib/ordered-items";
import type { ClassDiagramMember } from "../../../../entities/class-diagram";
import type { ClassDiagramCanvasActions } from "./class-diagram-actions";

export function ClassInlineMemberSection({
  actions,
  classId,
  memberType,
  members,
  title,
}: {
  readonly actions: ClassDiagramCanvasActions;
  readonly classId: string;
  readonly memberType: "attribute" | "method";
  readonly members: readonly ClassDiagramMember[];
  readonly title: string;
}) {
  return (
    <section className="class-diagram-member-section is-editing">
      <div className="class-diagram-member-header">
        <span>{title}</span>
        <button
          aria-label={t("{0}を追加", title)}
          className="class-diagram-inline-action nodrag nopan"
          type="button"
          onClick={() => {
            actions.onAddMember(classId, memberType);
          }}
        >
          <Plus size={13} />
        </button>
      </div>
      {members.length === 0 ? (
        <span className="class-diagram-member-empty">{t("なし")}</span>
      ) : (
        <div className="class-diagram-inline-member-list">
          {members.toSorted(byOrder).map((member) => (
            <ClassInlineMember
              actions={actions}
              classId={classId}
              key={member.id}
              member={member}
              memberType={memberType}
            />
          ))}
        </div>
      )}
    </section>
  );
}

function ClassInlineMember({
  actions,
  classId,
  member,
  memberType,
}: {
  readonly actions: ClassDiagramCanvasActions;
  readonly classId: string;
  readonly member: ClassDiagramMember;
  readonly memberType: "attribute" | "method";
}) {
  return (
    <div className="class-diagram-inline-member">
      <select
        aria-label={t("{0}の可視性", member.name)}
        className="class-diagram-inline-visibility nodrag nopan"
        value={member.visibility}
        onChange={(event) => {
          if (isMemberVisibility(event.currentTarget.value)) {
            actions.onChangeMember(classId, member.id, {
              visibility: event.currentTarget.value,
            });
          }
        }}
      >
        <option value="public">+</option>
        <option value="private">-</option>
        <option value="protected">#</option>
        <option value="package">~</option>
      </select>
      <InlineMemberInput
        ariaLabel={t("{0}の名前", member.name)}
        className="class-diagram-inline-member-name nodrag nopan"
        syncKey={`${member.id}-${member.name}`}
        value={member.name}
        onCommit={(name) => {
          actions.onChangeMember(classId, member.id, { name });
        }}
      />
      <InlineMemberInput
        ariaLabel={t("{0}の{1}", member.name, memberType === "method" ? t("戻り値") : t("型"))}
        className="class-diagram-inline-member-type nodrag nopan"
        syncKey={`${member.id}-${member.type ?? ""}`}
        value={member.type ?? ""}
        onCommit={(type) => {
          actions.onChangeMember(classId, member.id, {
            type: type.trim() === "" ? undefined : type,
          });
        }}
      />
      <button
        aria-label={t("{0}を削除", member.name)}
        className="class-diagram-inline-action is-danger nodrag nopan"
        type="button"
        onClick={() => {
          actions.onRemoveMember(classId, member.id);
        }}
      >
        <Trash2 size={12} />
      </button>
    </div>
  );
}

function InlineMemberInput({
  ariaLabel,
  className,
  syncKey,
  value,
  onCommit,
}: {
  readonly ariaLabel: string;
  readonly className: string;
  readonly onCommit: (value: string) => void;
  readonly syncKey: string;
  readonly value: string;
}) {
  return (
    <input
      aria-label={ariaLabel}
      className={className}
      defaultValue={value}
      key={syncKey}
      onBlur={(event) => {
        onCommit(event.currentTarget.value);
      }}
      onKeyDown={handleInlineInputKeyDown}
    />
  );
}

function isMemberVisibility(value: string): value is ClassDiagramMember["visibility"] {
  return value === "package" || value === "private" || value === "protected" || value === "public";
}
