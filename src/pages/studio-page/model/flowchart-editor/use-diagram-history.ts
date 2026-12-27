import { useRef, useState } from "react";

type HistoryState<TDiagram> = {
  readonly redoStack: readonly TDiagram[];
  readonly undoStack: readonly TDiagram[];
};

type StoredHistoryState<TDiagram> = HistoryState<TDiagram> & {
  readonly diagramId: string | undefined;
};

/**
 * 図の編集の履歴（元に戻す・やり直す）。図の種類によらず使う。
 * 図を切り替えると、その図の履歴は空から始まる。
 */
export function useDiagramHistory<TDiagram>(diagramId: string | undefined) {
  const noStoredHistory: StoredHistoryState<TDiagram> | undefined = undefined;
  const historyRef = useRef<StoredHistoryState<TDiagram> | undefined>(noStoredHistory);
  const [historyState, setHistoryState] = useState<StoredHistoryState<TDiagram>>(() =>
    toStoredHistory(diagramId, emptyHistory<TDiagram>()),
  );
  historyRef.current ??= toStoredHistory(diagramId, emptyHistory<TDiagram>());
  const currentHistory = getCurrentHistory(historyState, diagramId);
  const setHistory = (history: HistoryState<TDiagram>) => {
    const storedHistory = toStoredHistory(diagramId, history);
    historyRef.current = storedHistory;
    setHistoryState(storedHistory);
  };

  return {
    canRedo: currentHistory.redoStack.length > 0,
    canUndo: currentHistory.undoStack.length > 0,
    pushUndoEntry: (diagram: TDiagram) => {
      const history = getCurrentHistory(historyRef.current, diagramId);

      setHistory({
        redoStack: [],
        undoStack: [...history.undoStack, diagram],
      });
    },
    redo: (currentDiagram: TDiagram): TDiagram | undefined => {
      const history = getCurrentHistory(historyRef.current, diagramId);
      const [nextDiagram, ...nextRedoStack] = history.redoStack;

      if (nextDiagram === undefined) {
        return undefined;
      }

      setHistory({
        redoStack: nextRedoStack,
        undoStack: [...history.undoStack, currentDiagram],
      });
      return nextDiagram;
    },
    undo: (currentDiagram: TDiagram): TDiagram | undefined => {
      const history = getCurrentHistory(historyRef.current, diagramId);
      const previousDiagram = history.undoStack.at(-1);

      if (previousDiagram === undefined) {
        return undefined;
      }

      setHistory({
        redoStack: [currentDiagram, ...history.redoStack],
        undoStack: history.undoStack.slice(0, -1),
      });
      return previousDiagram;
    },
  };
}

function emptyHistory<TDiagram>(): HistoryState<TDiagram> {
  return { redoStack: [], undoStack: [] };
}

function getCurrentHistory<TDiagram>(
  history: StoredHistoryState<TDiagram> | undefined,
  diagramId: string | undefined,
): HistoryState<TDiagram> {
  if (history === undefined || history.diagramId !== diagramId) {
    return emptyHistory<TDiagram>();
  }

  return history;
}

function toStoredHistory<TDiagram>(
  diagramId: string | undefined,
  history: HistoryState<TDiagram>,
): StoredHistoryState<TDiagram> {
  return {
    ...history,
    diagramId,
  };
}
