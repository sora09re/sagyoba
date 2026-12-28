import { VisuallyHidden } from "@mantine/core";
import { ClipboardPaste, Copy, MessageSquarePlus, Pencil, Spline, Trash2 } from "lucide-react";
import { use } from "react";
import type { SelectedElement } from "../../../../entities/flowchart";
import { t } from "../../../../shared/lib/i18n";
import { CommentOnElementContext } from "../../../../shared/ui/comment-ports";
import { focusTextEnd } from "../../../../shared/ui/inputs";
import { PhoneBarButton } from "../../../../shared/ui/canvas";
import { PhoneEditButton } from "./phone-edit-button";
import { PhoneMoreMenu } from "./phone-more-menu";
import type { useFlowchartCanvas } from "./use-flowchart-canvas";

type PhoneSelectionBarProps = {
  readonly canvas: ReturnType<typeof useFlowchartCanvas>;
  readonly onConnect: () => void;
  readonly onDelete: () => void;
  readonly selectedElement: SelectedElement | undefined;
};

/** スマホで、選んだノードや線の操作を、指の届く画面の下に並べる。 */
export function PhoneSelectionBar({
  canvas,
  onConnect,
  onDelete,
  selectedElement,
}: PhoneSelectionBarProps) {
  const commentOn = use(CommentOnElementContext);
  const { clipboard, groups } = canvas;
  const rename = toRename(canvas, selectedElement);

  return (
    <div
      aria-label={t("選んだものの操作")}
      className="canvas-toolbar phone-bar phone-selection-bar"
      role="toolbar"
    >
      <VisuallyHidden aria-live="polite">{clipboard.status}</VisuallyHidden>
      {rename !== undefined && (
        <PhoneBarButton icon={<Pencil size={20} />} label={t("名前")} onClick={rename} />
      )}
      <NodeButtons
        clipboard={clipboard}
        onConnect={selectedElement?.type === "node" ? onConnect : undefined}
      />
      {commentOn !== undefined && selectedElement !== undefined && clipboard.selectedCount < 2 && (
        <PhoneBarButton
          icon={<MessageSquarePlus size={20} />}
          label={t("コメント")}
          onClick={() => {
            commentOn(selectedElement.id);
          }}
        />
      )}
      {groups.canGroupSelection ? <PhoneMoreMenu groups={groups} /> : <PhoneEditButton />}
      <PhoneBarButton icon={<Trash2 size={20} />} isDanger label={t("削除")} onClick={onDelete} />
    </div>
  );
}

function NodeButtons({
  clipboard,
  onConnect,
}: {
  readonly clipboard: PhoneSelectionBarProps["canvas"]["clipboard"];
  readonly onConnect: (() => void) | undefined;
}) {
  return (
    <>
      {onConnect !== undefined && clipboard.selectedCount < 2 && (
        <PhoneBarButton icon={<Spline size={20} />} label={t("つなぐ")} onClick={onConnect} />
      )}
      {clipboard.selectedCount > 0 && (
        <PhoneBarButton icon={<Copy size={20} />} label={t("コピー")} onClick={clipboard.copy} />
      )}
      {clipboard.canPaste && (
        <PhoneBarButton
          icon={<ClipboardPaste size={20} />}
          label={t("貼り付け")}
          onClick={() => void clipboard.paste()}
        />
      )}
    </>
  );
}

/** 選んだもの1つの名前を書き始める操作。いくつも選んでいるときと、名前の欄がない線では undefined。 */
function toRename(
  { beginEditingNode, canvasEdges, canvasRef, clipboard }: PhoneSelectionBarProps["canvas"],
  selectedElement: SelectedElement | undefined,
): (() => void) | undefined {
  if (selectedElement === undefined || clipboard.selectedCount > 1) return undefined;
  const { id, type } = selectedElement;
  if (type === "node") {
    return () => {
      beginEditingNode(id);
    };
  }
  if (!canvasEdges.some((edge) => edge.id === id)) return undefined;
  // 線を選ぶと、名前の入力欄が線の上に出ている。
  return () => {
    focusTextEnd(
      canvasRef.current?.querySelector<HTMLTextAreaElement>(
        `[data-edge-label="${CSS.escape(id)}"] textarea`,
      ),
    );
  };
}
