import { useState } from "react";
import {
  writeFlowchartLayoutComments,
  type FlowchartDiagram,
  type SelectedElement,
} from "@/entities/flowchart";
import { FlowchartCanvas } from "@/pages/studio-page";
import { AtlasCanvasFrame } from "./atlas-canvas-frame";
import type { DraftStorage } from "./draft-storage";
import { moveNodes } from "./move-nodes";

type AtlasCanvasViewProps = {
  /** HTML に書かれた Mermaid のテキスト。コピーでは、このテキストの位置の行だけを書き直す。 */
  readonly source: string;
  /** 位置の行と自動配置で置いた図。「下書きを捨てる」でこの図に戻す。 */
  readonly sourceDiagram: FlowchartDiagram;
  /** 下書きがあれば、その位置を入れた図。 */
  readonly initialDiagram: FlowchartDiagram;
  /** 最初に下書きがあったか。図を描いたあとは、この部品の中の状態で持つ。 */
  readonly initialHasDraft: boolean;
  readonly draftStorage: DraftStorage;
};

const noGroupedDiagram: FlowchartDiagram | undefined = undefined;
const noop = () => {};
const groupActions = {
  onChangeGroupLabel: noop,
  onGroupNodes: () => Promise.resolve(noGroupedDiagram),
  onMoveNodesToGroup: noop,
  onRemoveNodesFromGroup: noop,
};

/** HTML に埋め込む1枚の flowchart。ノードを動かし、位置の行を含んだ Mermaid をコピーできる。 */
export function AtlasCanvasView({
  draftStorage,
  initialHasDraft,
  initialDiagram,
  source,
  sourceDiagram,
}: AtlasCanvasViewProps) {
  const [diagram, setDiagram] = useState(initialDiagram);
  const [selectedElement, setSelectedElement] = useState<SelectedElement>();
  const [selectedGroupId, setSelectedGroupId] = useState<string>();
  const [hasDraft, setHasDraft] = useState(initialHasDraft);

  return (
    <AtlasCanvasFrame
      diagramVersion={diagram.updatedAt}
      draftStorage={draftStorage}
      hasDraft={hasDraft}
      toCopyText={() => writeFlowchartLayoutComments(source, diagram)}
      onDiscardDraft={() => {
        setDiagram({ ...sourceDiagram, updatedAt: new Date().toISOString() });
      }}
      onDraftCleared={() => {
        setHasDraft(false);
      }}
    >
      <FlowchartCanvas
        diagram={diagram}
        editable={false}
        keyboardScope="focused"
        groupActions={{ ...groupActions, onSelectGroup: setSelectedGroupId }}
        selectedElement={selectedElement}
        selectedGroupId={selectedGroupId}
        onBeginNodeMove={noop}
        onChangeEdgeLabel={noop}
        onChangeNodeLabel={noop}
        onClearSelection={() => {
          setSelectedElement(undefined);
        }}
        onCommitNodePositions={(updates) => {
          const next = moveNodes(diagram, updates);
          if (next === undefined) return;
          setDiagram(next);
          draftStorage.write(next.nodes);
          setHasDraft(true);
        }}
        onConnectElements={noop}
        onCreateNode={noop}
        onRemoveEdge={noop}
        onRemoveElements={noop}
        onSelectElement={setSelectedElement}
      />
    </AtlasCanvasFrame>
  );
}
