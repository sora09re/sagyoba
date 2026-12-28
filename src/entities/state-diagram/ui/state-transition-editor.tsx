import { t } from "../../../shared/lib/i18n";
import { Group, Select, Stack } from "@mantine/core";
import { canConnectStates } from "../model/state-diagram-scope";
import {
  removeStateDiagramElements,
  updateStateDiagramTransition,
} from "../model/state-diagram-editing";
import type { StateDiagramModel, StateDiagramTransition } from "../model/types";
import { CommitTextInput } from "../../../shared/ui/inputs";
import { ElementHeading } from "../../../shared/ui/canvas";
import type { StateCanvasEditor } from "./state-canvas-types";

type TransitionEditorProps = {
  readonly model: StateDiagramModel;
  readonly onClose: () => void;
  readonly onEdit: StateCanvasEditor;
  readonly transition: StateDiagramTransition;
};

/** 遷移の両端・イベント・ガード・アクションを編集する。Mermaid で書けない端は選べない。 */
export function StateTransitionEditor(props: TransitionEditorProps) {
  const { onClose, onEdit, transition } = props;
  return (
    <Stack className="inspector-section" gap="sm">
      <ElementHeading
        title={t("遷移")}
        onRemove={() => {
          onClose();
          void onEdit((current) =>
            removeStateDiagramElements(current, { stateIds: [], transitionIds: [transition.id] }),
          );
        }}
      />
      <TransitionEndpointFields {...props} />
      <TransitionTextFields {...props} />
    </Stack>
  );
}

function TransitionEndpointFields({ model, onEdit, transition }: TransitionEditorProps) {
  const toOptions = (side: "from" | "to") =>
    model.states.map((state) => {
      const from = side === "from" ? state.id : transition.fromStateId;
      const to = side === "to" ? state.id : transition.toStateId;
      return { disabled: !canConnectStates(model, from, to), label: state.label, value: state.id };
    });
  return (
    <Group gap="xs" grow>
      <Select
        allowDeselect={false}
        data={toOptions("from")}
        label={t("始点")}
        value={transition.fromStateId}
        onChange={(fromStateId) => {
          if (fromStateId === null) return;
          void onEdit((current) =>
            updateStateDiagramTransition(current, { fromStateId, transitionId: transition.id }),
          );
        }}
      />
      <Select
        allowDeselect={false}
        data={toOptions("to")}
        label={t("終点")}
        value={transition.toStateId}
        onChange={(toStateId) => {
          if (toStateId === null) return;
          void onEdit((current) =>
            updateStateDiagramTransition(current, { toStateId, transitionId: transition.id }),
          );
        }}
      />
    </Group>
  );
}

const textFields = [
  { key: "label", label: t("イベント") },
  { key: "guard", label: t("ガード") },
  { key: "action", label: t("アクション") },
] as const;

function TransitionTextFields({ onEdit, transition }: TransitionEditorProps) {
  return (
    <Stack gap="sm">
      {textFields.map((field) => (
        <CommitTextInput
          key={field.key}
          label={field.label}
          syncKey={`${transition.id}-${field.key}`}
          value={transition[field.key] ?? ""}
          onCommit={(value) => {
            const text = value.trim() === "" ? undefined : value;
            void onEdit((current) =>
              updateStateDiagramTransition(current, {
                [field.key]: text,
                transitionId: transition.id,
              }),
            );
          }}
        />
      ))}
    </Stack>
  );
}
