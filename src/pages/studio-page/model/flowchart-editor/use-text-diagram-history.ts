import { useRef } from "react";
import {
  editKanbanDocument,
  editMarkdownText,
  editTableDocument,
  type WrittenDocument,
} from "../../../../entities/flowchart";
import type { TextDiagram } from "../../../../features/studio-file";
import type { KanbanEdit } from "../../../../entities/kanban";
import type { TableEdit } from "../../../../entities/table";
import type { StateDiagram } from "../../../../entities/state-diagram";
import type { ErDiagram } from "../../../../entities/er-diagram";
import type { ClassDiagram } from "../../../../entities/class-diagram";
import type { SequenceDiagram } from "../../../../entities/sequence-diagram";
import { useDiagramHistory } from "./use-diagram-history";
import { useLatestDiagram } from "./use-latest-diagram";

/** フローチャート以外の図。 */
export type HistoryDiagram = WrittenDocument | SequenceDiagram | TextDiagram;

const noDiagram: HistoryDiagram | undefined = undefined;

/** 1回の編集。中身が同じ図を返したときは何も保存せず、履歴にも積まない。 */
export type HistoryDiagramEdit = (diagram: HistoryDiagram) => HistoryDiagram;
type EditableDiagram = SequenceDiagram | TextDiagram;
type DiagramOf<TType extends EditableDiagram["type"]> = Extract<
  EditableDiagram,
  { readonly type: TType }
>;
export type ClassDiagramEdit = (diagram: ClassDiagram) => ClassDiagram;
export type ErDiagramEdit = (diagram: ErDiagram) => ErDiagram;
export type StateDiagramEdit = (diagram: StateDiagram) => StateDiagram;
export type SequenceDiagramEdit = (diagram: SequenceDiagram) => SequenceDiagram;

/** 続けて文字を打ったときに、元に戻す1回分にまとめる間隔。 */
const typingMilliseconds = 1500;

/**
 * フローチャート以外の図の編集を、元に戻す・やり直すの履歴つきで保存する。
 * 編集はいつも最新の図（保存中の編集を含む）をもとに作るため、続けて操作しても前の編集が消えない。
 * 1回の apply が、元に戻す1回分になる。文字を続けて打つあいだは、まとめて1回分にする。
 */
export function useTextDiagramHistory(
  diagram: HistoryDiagram | undefined,
  saveDiagram: (diagram: HistoryDiagram) => Promise<HistoryDiagram>,
) {
  const history = useDiagramHistory<HistoryDiagram>(diagram?.id);
  const latestDiagram = useLatestDiagram(diagram, saveDiagram);
  const lastTypedAtRef = useRef(0);
  const restore = (next: HistoryDiagram | undefined) => {
    lastTypedAtRef.current = 0;
    return next === undefined ? Promise.resolve(noDiagram) : latestDiagram.save(next);
  };
  const apply = (
    edit: HistoryDiagramEdit,
    isTyping = false,
  ): Promise<HistoryDiagram | undefined> => {
    const current = latestDiagram.read();
    if (current === undefined) return Promise.resolve(noDiagram);
    const next = edit(current);
    // 中身が変わらない編集（並べ直しても同じ位置など）は、保存も履歴への追加もしない。
    if (next === current || JSON.stringify(next) === JSON.stringify(current)) {
      return Promise.resolve(current);
    }
    const typedAt = isTyping ? Date.now() : 0;
    if (typedAt - lastTypedAtRef.current >= typingMilliseconds || !isTyping)
      history.pushUndoEntry(current);
    lastTypedAtRef.current = typedAt;
    return latestDiagram.save(next);
  };
  /** その種類の図だけを編集する。ファイルの図の種類が変わっていたら、何も変えない。 */
  const applyTo = async <TType extends EditableDiagram["type"]>(
    type: TType,
    edit: (diagram: DiagramOf<TType>) => DiagramOf<TType>,
  ) => {
    const isTarget = (current: HistoryDiagram | undefined): current is DiagramOf<TType> =>
      current?.type === type;
    const next = await apply((current) => (isTarget(current) ? edit(current) : current));
    return isTarget(next) ? next : undefined;
  };

  return {
    apply,
    applyKanbanEdit: async (edit: KanbanEdit) => {
      await apply((current) =>
        current.type === "markdown" ? editKanbanDocument(current, edit) : current,
      );
    },
    /** ノートに文字を打つ。shown は、打つ前に画面に出ていた文。 */
    applyMarkdownText: async (shown: string, text: string) => {
      await apply(
        (current) =>
          current.type === "markdown" ? editMarkdownText(current, shown, text) : current,
        true,
      );
    },
    applyTableEdit: async (edit: TableEdit) => {
      await apply((current) =>
        current.type === "table" ? editTableDocument(current, edit) : current,
      );
    },
    applyClassDiagramEdit: (edit: ClassDiagramEdit) => applyTo("class", edit),
    applyErDiagramEdit: (edit: ErDiagramEdit) => applyTo("er", edit),
    applySequenceDiagramEdit: (edit: SequenceDiagramEdit) => applyTo("sequence", edit),
    applyStateDiagramEdit: (edit: StateDiagramEdit) => applyTo("state", edit),
    canRedo: history.canRedo,
    canUndo: history.canUndo,
    redo: () => {
      const current = latestDiagram.read();
      return restore(current === undefined ? undefined : history.redo(current));
    },
    undo: () => {
      const current = latestDiagram.read();
      return restore(current === undefined ? undefined : history.undo(current));
    },
  };
}
