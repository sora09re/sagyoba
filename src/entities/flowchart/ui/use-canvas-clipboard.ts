import { t } from "../../../shared/lib/i18n";
import { useRef, useState, type KeyboardEvent } from "react";
import { copyFlowchartNodes, type FlowchartFragment } from "../model/flowchart-clipboard";
import type { FlowchartDiagram, FlowchartPosition } from "../model/types";
import { toCanvasShortcutKey } from "../../../shared/ui/canvas";
import type { FlowCanvasElement } from "./flow-canvas-types";

export type PasteCanvasNodes = (
  fragment: FlowchartFragment,
  offset: FlowchartPosition,
) => Promise<FlowchartDiagram | undefined>;

type CanvasClipboardInput = {
  readonly diagram: FlowchartDiagram;
  readonly canvasNodes: readonly FlowCanvasElement[];
  readonly onPasteNodes: PasteCanvasNodes | undefined;
  readonly selectNodes: (nodeIds: readonly string[]) => void;
};

type ClipboardKeyActions = {
  readonly canPaste: boolean;
  readonly copy: () => void;
  readonly paste: () => Promise<void>;
  readonly selectedCount: number;
};

export function useCanvasClipboard({
  diagram,
  canvasNodes,
  onPasteNodes,
  selectNodes,
}: CanvasClipboardInput) {
  const [clipboard, setClipboard] = useState<FlowchartFragment | undefined>();
  const [status, setStatus] = useState("");
  const pasteCount = useRef(0);
  const pending = useRef(false);
  const [isPasting, setIsPasting] = useState(false);
  const selectedIds = canvasNodes
    .filter((node) => node.type === "flow-node" && node.selected === true)
    .map((node) => node.id);
  const copy = () => {
    if (selectedIds.length === 0) return;
    const positions = new Map(canvasNodes.map((node) => [node.id, node.position]));
    setClipboard(
      copyFlowchartNodes(
        {
          ...diagram,
          nodes: diagram.nodes.map((node) => ({
            ...node,
            position: positions.get(node.id) ?? node.position,
          })),
        },
        selectedIds,
      ),
    );
    pasteCount.current = 0;
    setStatus(t("{0} 個のノードをコピーしました", selectedIds.length));
  };
  const paste = async () => {
    if (clipboard === undefined || onPasteNodes === undefined || pending.current) return;
    pending.current = true;
    setIsPasting(true);
    const offset = 32 * (pasteCount.current + 1);
    try {
      const nextDiagram = await onPasteNodes(clipboard, { x: offset, y: offset });
      if (nextDiagram !== undefined) {
        const previousIds = new Set(diagram.nodes.map((node) => node.id));
        selectNodes(
          nextDiagram.nodes.filter((node) => !previousIds.has(node.id)).map((node) => node.id),
        );
        pasteCount.current += 1;
        setStatus(t("{0} 個のノードを貼り付けました", clipboard.nodes.length));
      }
    } catch {
      setStatus(t("貼り付けに失敗しました。もう一度お試しください。"));
    }
    pending.current = false;
    setIsPasting(false);
  };
  return {
    copy,
    paste,
    pressKey: (event: KeyboardEvent<HTMLElement>) => {
      pressClipboardKey(event, {
        canPaste: clipboard !== undefined,
        copy,
        paste,
        selectedCount: selectedIds.length,
      });
    },
    isPasting,
    selectedCount: selectedIds.length,
    status,
    canPaste: clipboard !== undefined && onPasteNodes !== undefined && !isPasting,
  };
}

/** ⌘/Ctrl+C・V で、コピーと貼り付け。 */
function pressClipboardKey(
  event: KeyboardEvent<HTMLElement>,
  { canPaste, copy, paste, selectedCount }: ClipboardKeyActions,
): void {
  const key = toCanvasShortcutKey(event);
  if (key === "c" && selectedCount > 0) {
    event.preventDefault();
    event.stopPropagation();
    copy();
  }
  if (key === "v" && canPaste) {
    event.preventDefault();
    event.stopPropagation();
    if (!event.repeat) void paste();
  }
}
