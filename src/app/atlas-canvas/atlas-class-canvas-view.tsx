import { useState } from "react";
import { writeClassLayoutComments, type TextDiagram } from "../../entities/flowchart";
import { ClassDiagramCanvas, type ClassDiagramSelection } from "../../pages/studio-page";
import { AtlasCanvasFrame } from "./atlas-canvas-frame";
import type { DraftStorage } from "./draft-storage";

type AtlasClassCanvasViewProps = {
  /** HTML に書かれた Mermaid のテキスト。コピーでは、このテキストの位置の行だけを書き直す。 */
  readonly source: string;
  /** 位置の行と自動配置で置いた図。「下書きを捨てる」でこの図に戻す。 */
  readonly sourceDiagram: TextDiagram;
  /** 下書きがあれば、その位置を入れた図。 */
  readonly initialDiagram: TextDiagram;
  readonly initialHasDraft: boolean;
  readonly draftStorage: DraftStorage;
};

/**
 * HTML に埋め込む1枚のクラス図。クラスを動かし、位置の行を含んだ Mermaid をコピーできる。
 * キャンバスは位置を動かすことだけができる（editable=false）ので、図への編集はクラスの移動だけになる。
 */
export function AtlasClassCanvasView({
  draftStorage,
  initialHasDraft,
  initialDiagram,
  source,
  sourceDiagram,
}: AtlasClassCanvasViewProps) {
  const [diagram, setDiagram] = useState(initialDiagram);
  const [selection, setSelection] = useState<ClassDiagramSelection>();
  const [hasDraft, setHasDraft] = useState(initialHasDraft);

  return (
    <AtlasCanvasFrame
      diagramVersion={diagram.updatedAt}
      draftStorage={draftStorage}
      hasDraft={hasDraft}
      toCopyText={() => writeClassLayoutComments(source, diagram)}
      onDiscardDraft={() => {
        setDiagram({ ...sourceDiagram, updatedAt: new Date().toISOString() });
      }}
      onDraftCleared={() => {
        setHasDraft(false);
      }}
    >
      <ClassDiagramCanvas
        diagram={diagram}
        editable={false}
        keyboardScope="focused"
        selection={selection}
        onClearSelection={() => {
          setSelection(undefined);
        }}
        onEdit={(edit) => {
          const edited = edit(diagram);
          if (edited === diagram) return Promise.resolve(diagram);
          const next = { ...edited, updatedAt: new Date().toISOString() };
          setDiagram(next);
          draftStorage.write(toClassPositions(next));
          setHasDraft(true);
          return Promise.resolve(next);
        }}
        onSelect={setSelection}
      />
    </AtlasCanvasFrame>
  );
}

function toClassPositions(diagram: TextDiagram) {
  const { classes = [], notes = [] } = diagram.classModel ?? {};
  return [...classes, ...notes].flatMap(({ id, position }) =>
    position === undefined ? [] : [{ id, position }],
  );
}
