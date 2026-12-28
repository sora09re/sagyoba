import { t } from "../../../shared/lib/i18n";
import { useRef, useState } from "react";
import {
  copyStateDiagramStates,
  pasteStateDiagramStates,
  type StateDiagramFragment,
} from "../model/state-diagram-clipboard";
import { toTopLevelStateIds } from "../model/state-diagram-composite";
import type { StateDiagram } from "../model/types";
import type { StateCanvasEditor, StateCanvasSelection } from "./state-canvas-types";

const pasteStep = 32;

/** 選んだ状態（複合状態は中身ごと）をコピーし、少しずつずらして貼り付ける。 */
export function useStateClipboard({
  diagram,
  onEdit,
  onSelect,
  selectStates,
  selectedStateIds,
}: {
  readonly diagram: StateDiagram;
  readonly onEdit: StateCanvasEditor;
  readonly onSelect: (selection: StateCanvasSelection) => void;
  readonly selectStates: (stateIds: readonly string[], selection: StateCanvasSelection) => void;
  readonly selectedStateIds: readonly string[];
}) {
  const [clipboard, setClipboard] = useState<StateDiagramFragment | undefined>();
  const [status, setStatus] = useState("");
  const [isPasting, setIsPasting] = useState(false);
  const pasteCount = useRef(0);
  const pending = useRef(false);

  const copy = () => {
    if (selectedStateIds.length === 0) return;
    setClipboard(copyStateDiagramStates(diagram, selectedStateIds));
    pasteCount.current = 0;
    setStatus(t("{0} 個の状態をコピーしました", selectedStateIds.length));
  };
  const paste = async () => {
    if (clipboard === undefined || pending.current) return;
    pending.current = true;
    setIsPasting(true);
    const offset = pasteStep * (pasteCount.current + 1);
    try {
      const before = new Set(diagram.stateModel.states.map((state) => state.id));
      const next = await onEdit((current) =>
        pasteStateDiagramStates(current, clipboard, { x: offset, y: offset }),
      );
      const model = next?.stateModel ?? { states: [], transitions: [] };
      const pastedIds = toTopLevelStateIds(
        model,
        model.states.filter((state) => !before.has(state.id)).map((state) => state.id),
      );
      const lastId = pastedIds.at(-1);
      if (lastId !== undefined) {
        const selection = { id: lastId, type: "state" } as const;
        onSelect(selection);
        selectStates(pastedIds, selection);
        pasteCount.current += 1;
        setStatus(t("{0} 個の状態を貼り付けました", clipboard.states.length));
      }
    } catch {
      setStatus(t("貼り付けに失敗しました。もう一度お試しください。"));
    }
    pending.current = false;
    setIsPasting(false);
  };

  return {
    canPaste: clipboard !== undefined && !isPasting,
    copy,
    isPasting,
    paste,
    status,
  };
}
