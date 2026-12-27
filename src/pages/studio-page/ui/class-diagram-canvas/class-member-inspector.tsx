import { t } from "../../../../shared/lib/i18n";
import { ActionIcon, Checkbox, Group, Select, Stack, Text, Title, Tooltip } from "@mantine/core";
import { Plus, Trash2 } from "lucide-react";
import { byOrder } from "../../../../shared/lib/ordered-items";
import type { ClassDiagramMember } from "../../../../entities/class-diagram";
import type { ClassDiagramCanvasActions } from "./class-diagram-actions";
import { CommitTextInput } from "../common/commit-text-input";

export function ClassMemberInspector({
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
    <Stack gap="xs">
      <Group justify="space-between">
        <Title order={4} size="h5">
          {title}
        </Title>
        <Tooltip label={t("{0}を追加", title)}>
          <ActionIcon
            aria-label={t("{0}を追加", title)}
            size="sm"
            variant="light"
            onClick={() => {
              actions.onAddMember(classId, memberType);
            }}
          >
            <Plus size={14} />
          </ActionIcon>
        </Tooltip>
      </Group>
      {members.length === 0 ? (
        <Text className="inspector-empty-state">{t("まだありません。")}</Text>
      ) : (
        members
          .toSorted(byOrder)
          .map((member) => (
            <ClassMemberEditor
              actions={actions}
              classId={classId}
              key={member.id}
              member={member}
              memberType={memberType}
            />
          ))
      )}
    </Stack>
  );
}

function ClassMemberEditor({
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
    <div className="class-inspector-member">
      <div className="class-inspector-member-fields">
        <Select
          allowDeselect={false}
          data={memberVisibilityOptions}
          label={t("可視性")}
          size="xs"
          value={member.visibility}
          onChange={(visibility) => {
            if (isMemberVisibility(visibility)) {
              actions.onChangeMember(classId, member.id, { visibility });
            }
          }}
        />
        <CommitTextInput
          label={t("名前")}
          syncKey={`${classId}-${member.id}-name`}
          value={member.name}
          onCommit={(name) => {
            actions.onChangeMember(classId, member.id, { name });
          }}
        />
        <ActionIcon
          aria-label={t("{0}を削除", member.name)}
          color="red"
          mt={22}
          variant="subtle"
          onClick={() => {
            actions.onRemoveMember(classId, member.id);
          }}
        >
          <Trash2 size={15} />
        </ActionIcon>
      </div>
      <CommitTextInput
        label={memberType === "method" ? t("戻り値の型") : t("型")}
        syncKey={`${classId}-${member.id}-type`}
        value={member.type ?? ""}
        onCommit={(type) => {
          actions.onChangeMember(classId, member.id, {
            type: type.trim() === "" ? undefined : type,
          });
        }}
      />
      <ClassMemberFlags
        actions={actions}
        classId={classId}
        member={member}
        memberType={memberType}
      />
    </div>
  );
}

function ClassMemberFlags({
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
    <Group gap="md">
      <Checkbox
        checked={member.isStatic === true}
        label="static"
        size="xs"
        onChange={(event) => {
          actions.onChangeMember(classId, member.id, {
            isStatic: event.currentTarget.checked,
          });
        }}
      />
      {memberType === "method" ? (
        <Checkbox
          checked={member.isAbstract === true}
          label={t("抽象")}
          size="xs"
          onChange={(event) => {
            actions.onChangeMember(classId, member.id, {
              isAbstract: event.currentTarget.checked,
            });
          }}
        />
      ) : undefined}
    </Group>
  );
}

const memberVisibilityOptions = [
  { label: "+ public", value: "public" },
  { label: "- private", value: "private" },
  { label: "# protected", value: "protected" },
  { label: "~ package", value: "package" },
] as const;

function isMemberVisibility(value: string | null): value is ClassDiagramMember["visibility"] {
  return value === "package" || value === "private" || value === "protected" || value === "public";
}
