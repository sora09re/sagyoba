import { ActionIcon, Group, Stack, Title, Tooltip } from "@mantine/core";
import { Plus, Trash2 } from "lucide-react";
import { byOrder } from "../../../shared/lib/ordered-items";
import { normalizeSequenceDiagram } from "../model/sequence-fragment-placement";
import { t } from "../../../shared/lib/i18n";
import { SequenceExtensionContent } from "./sequence-extension-content";
import type { SequenceInspectorFieldsProps } from "./sequence-inspector-types";

type ParticipantActivationsProps = Pick<
  SequenceInspectorFieldsProps,
  | "diagram"
  | "messageOptions"
  | "onAddActivation"
  | "onChangeSequenceExtension"
  | "onRemoveSequenceExtension"
> & { readonly participantId: string };

/** 参加者が処理中の期間（Activation）。図では生命線の上の細い帯で、押しにくいので、参加者の欄で直す。 */
export function ParticipantActivations({
  diagram,
  messageOptions,
  onAddActivation,
  onChangeSequenceExtension,
  onRemoveSequenceExtension,
  participantId,
}: ParticipantActivationsProps) {
  const { extensions = [], messages } = normalizeSequenceDiagram(diagram);
  const activations = extensions
    .filter((item) => item.kind === "activation" && item.participantId === participantId)
    .toSorted(byOrder);

  return (
    <Stack gap="xs">
      <Group justify="space-between">
        <Title order={4} size="h5">
          {t("処理中の期間")}
        </Title>
        <Tooltip label={t("処理中の期間を追加")}>
          <ActionIcon
            aria-label={t("処理中の期間を追加")}
            size="sm"
            variant="light"
            onClick={() => {
              onAddActivation(participantId);
            }}
          >
            <Plus size={14} />
          </ActionIcon>
        </Tooltip>
      </Group>
      {activations.map((activation) => (
        <div key={activation.id} className="sequence-activation-fields">
          <SequenceExtensionContent
            extension={activation}
            memberMessageIds={messages
              .filter(({ parentId }) => parentId === activation.id)
              .map(({ id }) => id)}
            messageOptions={messageOptions}
            onChangeSequenceExtension={onChangeSequenceExtension}
          />
          <ActionIcon
            aria-label={t("処理中の期間を削除")}
            color="red"
            variant="subtle"
            onClick={() => {
              onRemoveSequenceExtension(activation.id);
            }}
          >
            <Trash2 size={15} />
          </ActionIcon>
        </div>
      ))}
    </Stack>
  );
}
