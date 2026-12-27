import { t } from "../../../../shared/lib/i18n";
import { byOrder } from "../../../../shared/lib/ordered-items";
import type { ClassDiagramMember } from "../../../../entities/class-diagram";

export function ClassMemberSection({
  memberType,
  members,
  title,
}: {
  readonly memberType: "attribute" | "method";
  readonly members: readonly ClassDiagramMember[];
  readonly title: string;
}) {
  return (
    <section className="class-diagram-member-section">
      <div className="class-diagram-member-header">
        <span>{title}</span>
        <span>{members.length}</span>
      </div>
      {members.length === 0 ? (
        <span className="class-diagram-member-empty">{t("なし")}</span>
      ) : (
        <ul className="class-diagram-member-list">
          {members.toSorted(byOrder).map((member) => (
            <li className="class-diagram-member" key={member.id}>
              <span className="class-diagram-member-visibility">
                {toVisibilitySymbol(member.visibility)}
              </span>
              <span className={toMemberNameClassName(member, memberType)}>{member.name}</span>
              {member.type === undefined || member.type === "" ? undefined : (
                <span className="class-diagram-member-type">: {member.type}</span>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function toMemberNameClassName(
  member: ClassDiagramMember,
  memberType: "attribute" | "method",
): string {
  const classNames = ["class-diagram-member-name"];

  if (member.isStatic === true) {
    classNames.push("is-static");
  }

  if (memberType === "method" && member.isAbstract === true) {
    classNames.push("is-abstract");
  }

  return classNames.join(" ");
}

function toVisibilitySymbol(visibility: ClassDiagramMember["visibility"]): string {
  const symbolByVisibility = {
    package: "~",
    private: "-",
    protected: "#",
    public: "+",
  } as const satisfies Record<ClassDiagramMember["visibility"], string>;

  return symbolByVisibility[visibility];
}
