import { Select } from "@mantine/core";
import type {
  SequenceDiagram,
  SequenceFragment,
  SequenceNote,
} from "../../../entities/sequence-diagram";
import { t } from "../../../shared/lib/i18n";
import { CommitTextInput } from "./common/commit-text-input";
import { ElementHeading } from "./common/element-heading";
import { ParticipantActivations } from "./participant-activations";
import { SequenceExtensionFields } from "./sequence-extension-editor";
import { getSequenceFragmentKindLabel } from "./sequence-extension-options";
import type { SequenceInspectorFieldsProps } from "./sequence-inspector-types";
import { MessageEndpointFields, MessageTypeField } from "./sequence-message-fields";
import { participantKindOptions, toSequenceParticipantKind } from "./sequence-participant-kinds";

export function SelectedParticipant({
  participant,
  ...props
}: SequenceInspectorFieldsProps & {
  readonly participant: SequenceDiagram["participants"][number];
}) {
  const { diagram, onChangeParticipantKind, onChangeParticipantLabel } = props;
  const canRemove = diagram.participants.length > 2;

  return (
    <>
      <ElementHeading
        isRemoveDisabled={!canRemove}
        removeHint={canRemove ? undefined : t("参加者は2人より少なくできません")}
        title={t("参加者")}
        onRemove={() => {
          props.onClearSelection();
          props.onRemoveParticipant(participant.id);
        }}
      />
      <CommitTextInput
        label={t("参加者名")}
        syncKey={`${diagram.id}-${participant.id}`}
        value={participant.label}
        onCommit={(label) => {
          onChangeParticipantLabel(participant.id, label);
        }}
      />
      <Select
        allowDeselect={false}
        data={participantKindOptions}
        label={t("種別")}
        value={participant.kind ?? "participant"}
        onChange={(value) => {
          const kind = toSequenceParticipantKind(value);

          if (kind !== undefined) {
            onChangeParticipantKind(participant.id, kind);
          }
        }}
      />
      <ParticipantActivations {...props} participantId={participant.id} />
    </>
  );
}

export function SelectedMessage({
  diagram,
  message,
  participantOptions,
  onChangeMessage,
  onClearSelection,
  onRemoveMessage,
}: SequenceInspectorFieldsProps & {
  readonly message: SequenceDiagram["messages"][number];
}) {
  return (
    <>
      <ElementHeading
        title={t("メッセージ")}
        onRemove={() => {
          onClearSelection();
          onRemoveMessage(message.id);
        }}
      />
      <CommitTextInput
        label={t("ラベル")}
        syncKey={`${diagram.id}-${message.id}-label`}
        value={message.label}
        onCommit={(label) => {
          onChangeMessage(message.id, { ...message, label });
        }}
      />
      <MessageEndpointFields
        message={message}
        participantOptions={participantOptions}
        onChangeMessage={onChangeMessage}
      />
      <MessageTypeField message={message} onChangeMessage={onChangeMessage} />
    </>
  );
}

/** 選んだノートか枠の欄。 */
export function SelectedExtension({
  extension,
  memberMessageIds,
  ...props
}: SequenceInspectorFieldsProps & {
  readonly extension: SequenceFragment | SequenceNote;
  readonly memberMessageIds: readonly string[];
}) {
  const isNote = extension.kind === "note";

  return (
    <>
      <ElementHeading
        removeHint={isNote ? undefined : t("枠だけを消し、中身は1つ上の階層へ戻します")}
        title={isNote ? t("ノート") : getSequenceFragmentKindLabel(extension.kind)}
        onRemove={() => {
          props.onClearSelection();
          props.onRemoveSequenceExtension(extension.id);
        }}
      />
      <SequenceExtensionFields
        diagramId={props.diagram.id}
        extension={extension}
        memberMessageIds={memberMessageIds}
        messageOptions={props.messageOptions}
        participantOptions={props.participantOptions}
        onChangeSequenceExtension={props.onChangeSequenceExtension}
      />
    </>
  );
}
