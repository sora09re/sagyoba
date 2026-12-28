import { t } from "../../../shared/lib/i18n";
import type { MessageChangeInput } from "./sequence-message-types";
import { Group, Select } from "@mantine/core";
import { sequenceArrowTypes, toSequenceArrowType } from "../model/sequence-arrow-types";
import type { SequenceDiagram } from "../model/sequence-diagram-types";

const arrowTypeOptions = sequenceArrowTypes.map((arrowType) => ({
  label: arrowType.label,
  value: arrowType.id,
}));

export type ParticipantOptions = readonly { readonly label: string; readonly value: string }[];

export function MessageEndpointFields({
  message,
  participantOptions,
  onChangeMessage,
}: {
  readonly message: SequenceDiagram["messages"][number];
  readonly participantOptions: ParticipantOptions;
  readonly onChangeMessage: (messageId: string, input: MessageChangeInput) => void;
}) {
  return (
    <Group gap="xs" grow>
      <Select
        allowDeselect={false}
        data={participantOptions}
        label={t("送信元")}
        value={message.fromParticipantId}
        onChange={(fromParticipantId) => {
          if (typeof fromParticipantId === "string") {
            onChangeMessage(message.id, { ...message, fromParticipantId });
          }
        }}
      />
      <Select
        allowDeselect={false}
        data={participantOptions}
        label={t("送信先")}
        value={message.toParticipantId}
        onChange={(toParticipantId) => {
          if (typeof toParticipantId === "string") {
            onChangeMessage(message.id, { ...message, toParticipantId });
          }
        }}
      />
    </Group>
  );
}

export function MessageTypeField({
  message,
  onChangeMessage,
}: {
  readonly message: SequenceDiagram["messages"][number];
  readonly onChangeMessage: (messageId: string, input: MessageChangeInput) => void;
}) {
  return (
    <Select
      allowDeselect={false}
      data={arrowTypeOptions}
      label={t("矢印")}
      value={message.type}
      onChange={(value) => {
        const type = toSequenceArrowType(value);

        if (type !== undefined) {
          onChangeMessage(message.id, { ...message, type });
        }
      }}
    />
  );
}
