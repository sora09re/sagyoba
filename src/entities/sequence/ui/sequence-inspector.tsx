import { Stack } from "@mantine/core";
import type { ReactNode } from "react";
import { byOrder } from "../../../shared/lib/ordered-items";
import { findSequenceFragment, findSequenceNote } from "../model/sequence-extension";
import { normalizeSequenceDiagram } from "../model/sequence-fragment-placement";
import type { SequenceSelectionItem } from "../model/sequence-selection";
import type {
  SequenceInspectorFieldsProps,
  SequenceInspectorProps,
} from "./sequence-inspector-types";
import {
  SelectedExtension,
  SelectedMessage,
  SelectedParticipant,
} from "./sequence-selected-fields";

/** 図で選んだものの欄。 */
export function SequenceInspector(props: SequenceInspectorProps) {
  const { diagram, selection } = props;
  const fieldsProps = {
    ...props,
    messageOptions: diagram.messages
      .toSorted(byOrder)
      .map((message, index) => ({ label: `${index + 1}. ${message.label}`, value: message.id })),
    participantOptions: diagram.participants
      .toSorted(byOrder)
      .map((participant) => ({ label: participant.label, value: participant.id })),
  };

  return (
    // 別のものを選んだら、欄を作り直す（前の入力の途中を持ち越さない）。
    <Stack className="inspector-section" gap="sm" key={selection.id}>
      {renderSelectedFields(fieldsProps, selection)}
    </Stack>
  );
}

/** 選んだもの1つの欄。もう図にないものを指しているときは undefined。 */
function renderSelectedFields(
  props: SequenceInspectorFieldsProps,
  { id, kind }: SequenceSelectionItem,
): ReactNode {
  if (kind === "participant") {
    const participant = props.diagram.participants.find((item) => item.id === id);
    return participant && <SelectedParticipant {...props} participant={participant} />;
  }

  if (kind === "message") {
    const message = props.diagram.messages.find((item) => item.id === id);
    return message && <SelectedMessage {...props} message={message} />;
  }

  const diagram = normalizeSequenceDiagram(props.diagram);
  const extension =
    kind === "note" ? findSequenceNote(diagram, id) : findSequenceFragment(diagram, id);
  return (
    extension && (
      <SelectedExtension
        {...props}
        extension={extension}
        memberMessageIds={diagram.messages
          .filter((item) => item.parentId === id)
          .map((item) => item.id)}
      />
    )
  );
}
