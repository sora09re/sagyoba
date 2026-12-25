import { t } from "../../../../shared/lib/i18n";
import { Select, Stack } from "@mantine/core";
import {
  canChangeStateKind,
  removeStateDiagramElements,
  updateStateDiagramState,
  type StateDiagramModel,
  type StateDiagramState,
  type TextDiagram,
} from "../../../../entities/flowchart";
import { CommitTextarea } from "../common/commit-textarea";
import { ElementHeading } from "../common/element-heading";
import type { StateCanvasEditor, StateCanvasSelection } from "./state-canvas-types";
import { StateTransitionEditor } from "./state-transition-editor";

const stateKindOptions = [
  { label: t("状態"), value: "state" },
  { label: t("複合状態"), value: "composite" },
  { label: t("開始"), value: "start" },
  { label: t("終了"), value: "end" },
  { label: t("分岐"), value: "choice" },
  { label: t("フォーク"), value: "fork" },
  { label: t("結合"), value: "join" },
] as const satisfies readonly {
  readonly value: StateDiagramState["kind"];
  readonly label: string;
}[];

export type StateDiagramInspectorProps = {
  readonly diagram: TextDiagram;
  readonly onClearSelection: () => void;
  readonly onEdit: StateCanvasEditor;
  readonly selection: StateCanvasSelection;
};

/** 選んだ状態か遷移の欄。 */
export function StateDiagramInspector(props: StateDiagramInspectorProps) {
  const { diagram, selection } = props;
  const model = diagram.stateModel ?? { states: [], transitions: [] };
  const state =
    selection?.type === "state" ? model.states.find((item) => item.id === selection.id) : undefined;
  const transition =
    selection?.type === "transition"
      ? model.transitions.find((item) => item.id === selection.id)
      : undefined;
  if (state !== undefined) return <StateInspector {...props} model={model} state={state} />;
  return (
    transition !== undefined && (
      <StateTransitionEditor
        model={model}
        transition={transition}
        onClose={props.onClearSelection}
        onEdit={props.onEdit}
      />
    )
  );
}

function StateInspector({
  model,
  onClearSelection,
  onEdit,
  state,
}: StateDiagramInspectorProps & {
  readonly model: StateDiagramModel;
  readonly state: StateDiagramState;
}) {
  const isNamed = state.kind === "state" || state.kind === "composite";
  return (
    <Stack className="inspector-section" gap="sm">
      <ElementHeading
        title={state.kind === "composite" ? t("複合状態") : t("状態")}
        onRemove={() => {
          onClearSelection();
          void onEdit((current) =>
            removeStateDiagramElements(current, { stateIds: [state.id], transitionIds: [] }),
          );
        }}
      />
      <CommitTextarea
        disabled={!isNamed}
        label={t("状態名")}
        syncKey={`${state.id}-label`}
        value={state.label}
        onCommit={(label) => {
          const nextLabel = label.trim();
          if (nextLabel === "" || nextLabel === state.label) return;
          void onEdit((current) =>
            updateStateDiagramState(current, { label: nextLabel, stateId: state.id }),
          );
        }}
      />
      <Select
        allowDeselect={false}
        data={stateKindOptions.map((option) => ({
          ...option,
          disabled: !canChangeStateKind(model, state.id, option.value),
        }))}
        description={t("選べない種別は、中の状態や遷移が Mermaid で書けなくなるものです。")}
        label={t("種別")}
        value={state.kind}
        onChange={(kind) => {
          const option = stateKindOptions.find((item) => item.value === kind);
          if (option !== undefined) {
            void onEdit((current) =>
              updateStateDiagramState(current, { kind: option.value, stateId: state.id }),
            );
          }
        }}
      />
    </Stack>
  );
}
