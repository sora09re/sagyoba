import { Menu, UnstyledButton } from "@mantine/core";
import {
  ClipboardCopy,
  ClipboardPaste,
  CodeXml,
  Ellipsis,
  ImageDown,
  LayoutGrid,
  Plus,
  RotateCcw,
  RotateCw,
} from "lucide-react";
import { use } from "react";
import { t } from "../../../../shared/lib/i18n";
import { HistoryControlsContext } from "../pane-chrome/history-controls-context";
import { useDiagramImage } from "../diagram-canvas/use-diagram-image";
import { toFlowchartImageSource } from "./flowchart-image-source";
import { PhoneBarButton } from "./phone-bar-button";
import type { useFlowchartCanvas } from "./use-flowchart-canvas";

type PhoneToolbarProps = {
  readonly canvas: ReturnType<typeof useFlowchartCanvas>;
  readonly title: string;
};

/** スマホで何も選んでいないときの帯。よく使うものだけを並べ、残りは「ほかの操作」に入れる。 */
export function PhoneToolbar({ canvas, title }: PhoneToolbarProps) {
  const history = use(HistoryControlsContext);
  const { autoLayout, canvasRef, clearSelection, handleAddNodeAtCenter } = canvas;
  const image = useDiagramImage({
    onBeforeCapture: clearSelection,
    resolveSource: () => toFlowchartImageSource(canvasRef.current),
    title,
  });
  const message = autoLayout.error === "" ? image.message : autoLayout.error;

  return (
    <>
      {message !== "" && (
        <output key={message} className="phone-bar-status" data-working={image.isWorking}>
          {message}
        </output>
      )}
      <div aria-label={t("フローチャート操作")} className="canvas-toolbar phone-bar" role="toolbar">
        <PhoneBarButton
          icon={<Plus size={20} />}
          label={t("追加")}
          onClick={handleAddNodeAtCenter}
        />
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
        <DiagramMenu canvas={canvas} image={image} />
      </div>
    </>
  );
}

function DiagramMenu({
  canvas: { autoLayout, clipboard },
  image,
}: Pick<PhoneToolbarProps, "canvas"> & { readonly image: ReturnType<typeof useDiagramImage> }) {
  return (
    <Menu position="top-end" shadow="md" width={240} withinPortal>
      <Menu.Target>
        <UnstyledButton className="phone-bar-action">
          <Ellipsis size={20} />
          {t("ほかの操作")}
        </UnstyledButton>
      </Menu.Target>
      <Menu.Dropdown className="phone-bar-menu">
        {clipboard.canPaste && (
          <Menu.Item
            leftSection={<ClipboardPaste size={16} />}
            onClick={() => void clipboard.paste()}
          >
            {t("ノードを貼り付け")}
          </Menu.Item>
        )}
        <Menu.Item
          disabled={autoLayout.disabled}
          leftSection={<LayoutGrid size={16} />}
          onClick={() => void autoLayout.arrange()}
        >
          {t("自動整列")}
        </Menu.Item>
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
      </Menu.Dropdown>
    </Menu>
  );
}
