import { t } from "../../../shared/lib/i18n";
import { BoxSelect, ListOrdered, MoveRight, StickyNote, UserPlus } from "lucide-react";
import { LayerImageButtons, type LayerImageTarget } from "./diagram-canvas/diagram-image-buttons";
import { CanvasToolbarButton } from "./diagram-canvas/canvas-toolbar-buttons";
import { HistoryButtons } from "./pane-chrome/history-buttons";
import { sequenceImageExcludes, sequenceImageItems } from "./sequence-image-source";

export type SequenceCanvasToolbarProps = {
  /** メッセージ・ノート・枠のどれかを選んでいる。 */
  readonly canWrap: boolean;
  readonly image: LayerImageTarget;
  readonly onAddMessage: () => void;
  readonly onAddNote: () => void;
  readonly onAddParticipant: () => void;
  readonly onToggleNumbers: () => void;
  readonly onWrap: () => void;
  /** メッセージに番号を付けている。 */
  readonly showsNumbers: boolean;
};

/** キャンバス右下の追加の欄。状態遷移図の右下の欄と同じ形にする。 */
export function SequenceCanvasToolbar({
  canWrap,
  image,
  onAddMessage,
  onAddNote,
  onAddParticipant,
  onToggleNumbers,
  onWrap,
  showsNumbers,
}: SequenceCanvasToolbarProps) {
  return (
    <div className="canvas-toolbar" role="toolbar" aria-label={t("シーケンス図操作")}>
      <HistoryButtons />
      <LayerImageButtons
        excludes={sequenceImageExcludes}
        items={sequenceImageItems}
        target={image}
      />
      <NumbersButton showsNumbers={showsNumbers} onToggleNumbers={onToggleNumbers} />
      <CanvasToolbarButton
        label={t("枠で囲む")}
        disabled={!canWrap}
        onClick={onWrap}
        tooltip={
          canWrap
            ? t("選んだものを枠（loop・alt など）で囲む（⌘G / Ctrl+G）")
            : t("メッセージやノートを選んでから使えます（Shift・⌘ クリックで複数選べます）")
        }
      >
        <BoxSelect size={20} />
      </CanvasToolbarButton>
      <CanvasToolbarButton
        label={t("ノートを追加")}
        onClick={onAddNote}
        tooltip={t("ノートを追加（ダブルクリックで文字を直せます）")}
      >
        <StickyNote size={20} />
      </CanvasToolbarButton>
      <CanvasToolbarButton
        label={t("メッセージを追加")}
        onClick={onAddMessage}
        tooltip={
          canWrap
            ? t("選んだもののすぐ下にメッセージを追加")
            : t("メッセージを追加（生命線から別の生命線へドラッグしても追加できます）")
        }
      >
        <MoveRight size={20} />
      </CanvasToolbarButton>
      <CanvasToolbarButton
        label={t("参加者を右端に追加")}
        variant="filled"
        onClick={onAddParticipant}
        tooltip={t("参加者を追加（右端の＋でも追加できます）")}
      >
        <UserPlus size={20} />
      </CanvasToolbarButton>
    </div>
  );
}

function NumbersButton({
  onToggleNumbers,
  showsNumbers,
}: Pick<SequenceCanvasToolbarProps, "onToggleNumbers" | "showsNumbers">) {
  return (
    <CanvasToolbarButton
      label={t("番号を表示")}
      aria-pressed={showsNumbers}
      variant={showsNumbers ? "light" : "default"}
      onClick={onToggleNumbers}
      tooltip={showsNumbers ? t("番号を隠す") : t("番号を表示")}
    >
      <ListOrdered size={20} />
    </CanvasToolbarButton>
  );
}
