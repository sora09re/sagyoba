import { t } from "../../../../shared/lib/i18n";
import { ActionIcon, Text, Tooltip } from "@mantine/core";
import { ClipboardCopy, CodeXml, ImageDown } from "lucide-react";
import type { RefObject } from "react";
import { toLayerImageSource, toReactFlowImageSource } from "./diagram-image-export";
import { useDiagramImage, type DiagramImageInput } from "./use-diagram-image";

type DiagramImageButtonsProps = DiagramImageInput & {
  readonly size?: "lg" | "md" | "xl";
};

/** キャンバスで整えた図を、そのまま PNG で保存・コピーするボタン。 */
export function DiagramImageButtons({
  onBeforeCapture,
  resolveSource,
  size = "xl",
  title,
}: DiagramImageButtonsProps) {
  const iconSize = { lg: 17, md: 15, xl: 20 }[size];

  const { copy, copyMarkdown, isWorking, message, save } = useDiagramImage({
    onBeforeCapture,
    resolveSource,
    title,
  });

  return (
    <>
      {message !== "" && (
        <Text component="output" size="xs" aria-live="polite">
          {message}
        </Text>
      )}
      <Tooltip label={t("図を PNG で保存")}>
        <ActionIcon
          aria-label={t("図を PNG で保存")}
          loading={isWorking}
          size={size}
          variant="default"
          onClick={() => void save()}
        >
          <ImageDown size={iconSize} />
        </ActionIcon>
      </Tooltip>
      <Tooltip label={t("図を PNG でコピー")}>
        <ActionIcon
          aria-label={t("図を PNG でコピー")}
          disabled={isWorking}
          size={size}
          variant="default"
          onClick={() => void copy()}
        >
          <ClipboardCopy size={iconSize} />
        </ActionIcon>
      </Tooltip>
      {copyMarkdown !== undefined && (
        <Tooltip label={t("Markdown としてコピー")}>
          <ActionIcon
            aria-label={t("Markdown としてコピー")}
            size={size}
            variant="default"
            onClick={() => void copyMarkdown()}
          >
            <CodeXml size={iconSize} />
          </ActionIcon>
        </Tooltip>
      )}
    </>
  );
}

/** 自前で拡大と移動をしている層（クラス図、ER 図、シーケンス図）を、画像にする対象。 */
export type LayerImageTarget = {
  readonly layerRef: RefObject<HTMLElement | null>;
  readonly onBeforeCapture: () => void;
  readonly title: string;
};

/** 層を写す画像のボタン。範囲を決める要素と、入れない要素を図ごとに渡す。 */
export function LayerImageButtons({
  excludes,
  items,
  size,
  target,
}: {
  readonly excludes: readonly string[];
  readonly items: readonly string[];
  readonly size?: DiagramImageButtonsProps["size"];
  readonly target: LayerImageTarget;
}) {
  return (
    <DiagramImageButtons
      resolveSource={() => toLayerImageSource(target.layerRef.current, { excludes, items })}
      size={size}
      title={target.title}
      onBeforeCapture={target.onBeforeCapture}
    />
  );
}

/** React Flow で描く図の、画像のボタン。 */
export function ReactFlowImageButtons({
  target,
  ...source
}: {
  readonly excludes: readonly string[];
  readonly items: readonly string[];
  readonly target: LayerImageTarget;
}) {
  return (
    <DiagramImageButtons
      resolveSource={() => toReactFlowImageSource(target.layerRef.current, source)}
      title={target.title}
      onBeforeCapture={target.onBeforeCapture}
    />
  );
}
