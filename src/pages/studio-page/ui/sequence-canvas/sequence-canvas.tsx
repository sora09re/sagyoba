import { t } from "../../../../shared/lib/i18n";
import { Text } from "@mantine/core";
import { useRef } from "react";
import { byOrder } from "../../../../shared/lib/diagram-core";
import { normalizeSequenceDiagram, type SequenceDiagram } from "../../../../entities/flowchart";
import { useIsPhone } from "../comments/is-phone";
import { SequenceCanvasControls } from "./sequence-canvas-controls";
import { createSequenceCanvasMetrics } from "./sequence-canvas-layout";
import { SequenceCanvasStage } from "./sequence-canvas-stage";
import { createSequenceTimelineLayout } from "./sequence-canvas-timeline";
import {
  type SequenceInteractionInput,
  useSequenceCanvasInteraction,
} from "./use-sequence-canvas-interaction";

type SequenceCanvasProps = Pick<SequenceInteractionInput, "actions" | "onSelect" | "selection"> & {
  readonly diagram: SequenceDiagram | undefined;
};

export function SequenceCanvas({ actions, diagram, onSelect, selection }: SequenceCanvasProps) {
  if (diagram === undefined) {
    return (
      <section className="sequence-canvas app-panel" aria-label={t("シーケンス図キャンバス")}>
        <Text className="sequence-canvas-empty">
          {t("シーケンス図を作成または選択してください。")}
        </Text>
      </section>
    );
  }

  return (
    <section className="sequence-canvas app-panel" aria-label={t("シーケンス図キャンバス")}>
      <SequenceDiagramEditor
        actions={actions}
        diagram={diagram}
        key={diagram.id}
        selection={selection}
        onSelect={onSelect}
      />
    </section>
  );
}

function SequenceDiagramEditor({
  actions,
  diagram: savedDiagram,
  onSelect,
  selection,
}: SequenceCanvasProps & { readonly diagram: SequenceDiagram }) {
  const diagram = normalizeSequenceDiagram(savedDiagram);
  const participants = diagram.participants.toSorted(byOrder);
  const messages = diagram.messages.toSorted(byOrder);
  const extensions = (diagram.extensions ?? []).toSorted(byOrder);
  const timelineLayout = createSequenceTimelineLayout(diagram);
  const metrics = createSequenceCanvasMetrics({
    extensions,
    messages,
    participants,
    timelineLayout,
  });
  const interaction = useSequenceCanvasInteraction({
    actions,
    diagram,
    messages,
    metrics,
    participants,
    selection,
    timelineLayout,
    onSelect,
  });
  const isPhone = useIsPhone();
  const scrollContentRef = useRef<HTMLDivElement>(null);
  const addParticipant = () => void interaction.addAndEdit("participant", actions.onAddParticipant);

  return (
    <div className="sequence-diagram-frame">
      <SequenceCanvasStage
        actions={actions}
        diagram={diagram}
        extensions={extensions}
        interaction={interaction}
        isPhone={isPhone}
        messages={messages}
        metrics={metrics}
        participants={participants}
        scrollContentRef={scrollContentRef}
        timelineLayout={timelineLayout}
        onAddParticipant={addParticipant}
      />
      <SequenceCanvasControls
        actions={actions}
        diagram={diagram}
        interaction={interaction}
        isPhone={isPhone}
        scrollContentRef={scrollContentRef}
        onAddParticipant={addParticipant}
      />
    </div>
  );
}
