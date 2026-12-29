import { useState } from "react";
import {
  generateDiagramMermaid,
  type StudioFile,
  type StudioFileRepository,
} from "../../../../entities/flowchart";
import {
  clearSideDocumentId,
  readSideDocumentId,
  writeSideDocumentId,
} from "../workspace/last-opened-file";
import { markFileOpened } from "../workspace/new-files";
import { useIsOverlay } from "../studio-tools/use-panel-layout";
import { useDiagramEditors } from "../flowchart-editor/use-diagram-editors";

export type SideDocument = ReturnType<typeof useSideDocument>;

/** 右で開いているもの。保存の仕方より先に作り、保存したものに替えられるようにする。 */
export function useSideState() {
  const [opened, setOpened] = useState<StudioFile>();
  return {
    opened,
    /** ファイルが消えたものを右で開いていれば、閉じる。 */
    closeRemoved: (ids: readonly string[]) => {
      setOpened((current) =>
        current !== undefined && ids.includes(current.id) ? undefined : current,
      );
      const storedId = readSideDocumentId();
      if (storedId !== undefined && ids.includes(storedId)) clearSideDocumentId();
    },
    /** 保存した図が右で開いているものなら、新しいものに替える。 */
    replace: (saved: StudioFile) => {
      setOpened((current) => (current?.id === saved.id ? saved : current));
    },
    setOpened,
  };
}

type SideDocumentInput = {
  readonly repository: StudioFileRepository;
  readonly saveDiagram: <TDiagram extends StudioFile>(diagram: TDiagram) => Promise<TDiagram>;
  /** 左で開いている図。同じものは、右には出さない。 */
  readonly selectedId: string | undefined;
  readonly state: ReturnType<typeof useSideState>;
};

/** 右に並べて開く、もう1つの図かノート。左と同じように編集できて、履歴は別に持つ。 */
export function useSideDocument({ repository, saveDiagram, selectedId, state }: SideDocumentInput) {
  const { opened, setOpened } = state;
  const [isActive, setIsActive] = useState(false);
  const isOverlay = useIsOverlay();
  const editors = useDiagramEditors(opened, saveDiagram);
  const document = isOverlay || opened?.id === selectedId ? undefined : opened;
  const show = (next?: StudioFile) => {
    setOpened(next);
    if (next === undefined) setIsActive(false);
    writeSideDocumentId(next?.id);
    if (next !== undefined) markFileOpened(next.id);
  };

  const open = async (id: string) => {
    const diagram = await repository.get(id);
    if (diagram !== undefined) show(diagram);
  };

  return {
    close: () => {
      show();
    },
    closeRemoved: state.closeRemoved,
    document,
    editors,
    /** 左右のうち、最後に触ったのが右か。 */
    isActive: isActive && document !== undefined,
    open,
    mermaidCode: document === undefined ? "" : generateDiagramMermaid(document),
    /** 見えていなくても、覚えているもの。 */
    opened,
    setIsActive,
    show,
    /** 右に開く。もう開いていれば閉じる。 */
    toggle: (id: string) => {
      if (document?.id === id) show();
      else void open(id);
    },
  };
}
