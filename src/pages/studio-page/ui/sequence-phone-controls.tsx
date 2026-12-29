import { Menu, UnstyledButton } from "@mantine/core";
import {
  ClipboardCopy,
  CodeXml,
  Ellipsis,
  ImageDown,
  ListOrdered,
  MoveRight,
  Plus,
  RotateCcw,
  RotateCw,
  StickyNote,
  UserPlus,
  X,
} from "lucide-react";
import { use } from "react";
import { t } from "../../../shared/lib/i18n";
import { HistoryControlsContext } from "./pane-chrome/history-controls-context";
import { useDiagramImage } from "./diagram-canvas/use-diagram-image";
import { PhoneBarButton } from "./flowchart-canvas/phone-bar-button";
import type { SequenceCanvasToolbarProps } from "./sequence-canvas-toolbar";
import { toSequenceImageSource } from "./sequence-image-source";

/** スマホで何も選んでいないときの、画面の下の帯。 */
export function SequencePhoneToolbar({
  image,
  onAddMessage,
  onAddNote,
  onAddParticipant,
  onToggleNumbers,
  showsNumbers,
}: SequenceCanvasToolbarProps) {
  const history = use(HistoryControlsContext);

  return (
    <div aria-label={t("シーケンス図操作")} className="canvas-toolbar phone-bar" role="toolbar">
      <Menu position="top-start" shadow="md" width={240} withinPortal>
        <Menu.Target>
          <UnstyledButton className="phone-bar-action">
            <Plus size={20} />
            {t("追加")}
          </UnstyledButton>
        </Menu.Target>
        <Menu.Dropdown className="phone-bar-menu">
          <Menu.Item leftSection={<MoveRight size={16} />} onClick={onAddMessage}>
            {t("メッセージ")}
          </Menu.Item>
          <Menu.Item leftSection={<StickyNote size={16} />} onClick={onAddNote}>
            {t("ノート")}
          </Menu.Item>
          <Menu.Item leftSection={<UserPlus size={16} />} onClick={onAddParticipant}>
            {t("参加者")}
          </Menu.Item>
        </Menu.Dropdown>
      </Menu>
      {history !== undefined && (
        <>
          <PhoneBarButton
            disabled={!history.canUndo}
            icon={<RotateCcw size={20} />}
            label={t("元に戻す")}
            onClick={history.onUndo}
          />
          <PhoneBarButton
            disabled={!history.canRedo}
            icon={<RotateCw size={20} />}
            label={t("やり直す")}
            onClick={history.onRedo}
          />
        </>
      )}
      <ImageMenu image={image} showsNumbers={showsNumbers} onToggleNumbers={onToggleNumbers} />
    </div>
  );
}

function ImageMenu({
  image: target,
  onToggleNumbers,
  showsNumbers,
}: Pick<SequenceCanvasToolbarProps, "image" | "onToggleNumbers" | "showsNumbers">) {
  const image = useDiagramImage({
    onBeforeCapture: target.onBeforeCapture,
    resolveSource: () => toSequenceImageSource(target.layerRef.current),
    title: target.title,
  });

  return (
    <>
      {image.message !== "" && (
        <output
          key={image.message}
          className="phone-bar-status sequence-phone-status"
          data-working={image.isWorking}
        >
          {image.message}
        </output>
      )}
      <Menu position="top-end" shadow="md" width={240} withinPortal>
        <Menu.Target>
          <UnstyledButton className="phone-bar-action">
            <Ellipsis size={20} />
            {t("ほかの操作")}
          </UnstyledButton>
        </Menu.Target>
        <Menu.Dropdown className="phone-bar-menu">
          <Menu.Item
            disabled={image.isWorking}
            leftSection={<ImageDown size={16} />}
            onClick={() => void image.save()}
          >
            {t("図を PNG で保存")}
          </Menu.Item>
          <Menu.Item
            disabled={image.isWorking}
            leftSection={<ClipboardCopy size={16} />}
            onClick={() => void image.copy()}
          >
            {t("図を PNG でコピー")}
          </Menu.Item>
          {image.copyMarkdown !== undefined && (
            <Menu.Item
              leftSection={<CodeXml size={16} />}
              onClick={() => void image.copyMarkdown?.()}
            >
              {t("Markdown としてコピー")}
            </Menu.Item>
          )}
          <Menu.Item leftSection={<ListOrdered size={16} />} onClick={onToggleNumbers}>
            {showsNumbers ? t("番号を隠す") : t("番号を表示")}
          </Menu.Item>
        </Menu.Dropdown>
      </Menu>
    </>
  );
}

/** 「つなぐ」を押した後、相手の参加者が押されるのを待つあいだの帯。 */
export function SequencePhoneConnectBar({ onCancel }: { readonly onCancel: () => void }) {
  return (
    <div
      aria-label={t("メッセージをつなぐ")}
      className="canvas-toolbar phone-bar phone-selection-bar"
      role="toolbar"
    >
      <output className="phone-connect-guide">
        {t("相手の参加者を選んでください。同じ参加者を選ぶと、自分へのメッセージになります")}
      </output>
      <PhoneBarButton icon={<X size={20} />} label={t("やめる")} onClick={onCancel} />
    </div>
  );
}
