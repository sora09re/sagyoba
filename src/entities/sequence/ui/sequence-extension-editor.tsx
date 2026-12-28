import { Select, Stack } from "@mantine/core";
import type { SequenceExtensionInput } from "../model/sequence-diagram-extension";
import type { SequenceFragment, SequenceNote } from "../model/sequence-diagram-types";
import { t } from "../../../shared/lib/i18n";
import { CommitTextInput } from "../../../shared/ui/inputs";
import { SequenceExtensionContent } from "./sequence-extension-content";
import type { ParticipantOptions } from "./sequence-message-fields";

type SequenceExtensionFieldsProps = {
  readonly diagramId: string;
  readonly extension: SequenceFragment | SequenceNote;
  /** 枠のすぐ下に入っているメッセージ。 */
  readonly memberMessageIds: readonly string[];
  readonly messageOptions: readonly { readonly label: string; readonly value: string }[];
  readonly onChangeSequenceExtension: (extensionId: string, input: SequenceExtensionInput) => void;
  readonly participantOptions: ParticipantOptions;
};

/** ノートか枠1つの欄。 */
export function SequenceExtensionFields({
  diagramId,
  extension,
  memberMessageIds,
  messageOptions,
  participantOptions,
  onChangeSequenceExtension,
}: SequenceExtensionFieldsProps) {
  return (
    <>
      <CommitTextInput
        label={t("ラベル")}
        syncKey={`${diagramId}-${extension.id}-label`}
        value={extension.label}
        onCommit={(label) => {
          onChangeSequenceExtension(extension.id, { ...extension, label });
        }}
      />
      <SequenceExtensionParticipants
        extension={extension}
        participantOptions={participantOptions}
        onChangeSequenceExtension={onChangeSequenceExtension}
      />
      <SequenceExtensionContent
        extension={extension}
        memberMessageIds={memberMessageIds}
        messageOptions={messageOptions}
        onChangeSequenceExtension={onChangeSequenceExtension}
      />
    </>
  );
}

function SequenceExtensionParticipants({
  extension,
  participantOptions,
  onChangeSequenceExtension,
}: {
  readonly extension: SequenceFragment | SequenceNote;
  readonly onChangeSequenceExtension: (extensionId: string, input: SequenceExtensionInput) => void;
  readonly participantOptions: ParticipantOptions;
}) {
  return (
    <Stack gap="xs">
      <Select
        allowDeselect={false}
        data={participantOptions}
        label={extension.kind === "note" ? t("対象") : t("主な参加者")}
        value={extension.participantId}
        onChange={(participantId) => {
          if (typeof participantId === "string") {
            onChangeSequenceExtension(extension.id, { ...extension, participantId });
          }
        }}
      />
      <Select
        allowDeselect={false}
        data={participantOptions}
        disabled={isSecondParticipantDisabled(extension)}
        label={toSecondParticipantLabel(extension)}
        value={extension.secondParticipantId ?? extension.participantId}
        onChange={(secondParticipantId) => {
          if (typeof secondParticipantId === "string") {
            onChangeSequenceExtension(extension.id, { ...extension, secondParticipantId });
          }
        }}
      />
    </Stack>
  );
}

function isSecondParticipantDisabled(extension: SequenceFragment | SequenceNote): boolean {
  if (extension.kind !== "note") {
    return false;
  }

  return extension.notePlacement !== "over" && extension.notePlacement !== undefined;
}

function toSecondParticipantLabel(extension: SequenceFragment | SequenceNote): string {
  if (extension.kind === "note") {
    return extension.notePlacement === "over" || extension.notePlacement === undefined
      ? t("ノートをまたがせる参加者")
      : t("左右に置くときは使いません");
  }

  return t("相手");
}
