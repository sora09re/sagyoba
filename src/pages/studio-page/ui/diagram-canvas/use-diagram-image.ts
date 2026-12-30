import { use, useState } from "react";
import { copyText } from "../../../../shared/lib/clipboard";
import { t } from "../../../../shared/lib/i18n";
import { toMermaidDownloadFilename } from "../../model/mermaid-output/mermaid-image-download";
import { toMermaidMarkdownCodeBlock } from "../../model/mermaid-output/mermaid-markdown";
import { MermaidCodeContext } from "../pane-chrome/mermaid-code-context";
import { renderDiagramImage, type DiagramImageSource } from "./diagram-image-export";

type DiagramImageStatus =
  | "codeCopied"
  | "codeFailed"
  | "copied"
  | "failed"
  | "idle"
  | "saved"
  | "working";

const statusLabels: Record<DiagramImageStatus, string> = {
  codeCopied: t("Markdown としてコピーしました"),
  codeFailed: t("コピーできませんでした"),
  copied: t("画像をコピーしました"),
  failed: t("画像を作れませんでした"),
  idle: "",
  saved: t("画像を保存しました"),
  working: t("画像を作っています"),
};

export type DiagramImageInput = {
  /** 画像にする前に、選択などの操作の表示を外す。 */
  readonly onBeforeCapture?: () => void;
  /** 今のキャンバスの、画像にする層。図がなければ undefined。 */
  readonly resolveSource: () => DiagramImageSource | undefined;
  readonly title: string;
};

/** 図を PNG で保存・コピーする操作、Markdown としてコピーする操作と、その結果を伝える文。 */
export function useDiagramImage({ onBeforeCapture, resolveSource, title }: DiagramImageInput) {
  const mermaidCode = use(MermaidCodeContext);
  const [status, setStatus] = useState<DiagramImageStatus>("idle");

  const render = async (): Promise<Blob> => {
    onBeforeCapture?.();
    await waitForPaint();
    const source = resolveSource();

    if (source === undefined) {
      throw new Error(t("画像にする図がありません。"));
    }

    return renderDiagramImage(source);
  };

  const save = async () => {
    setStatus("working");

    try {
      downloadBlob(await render(), toMermaidDownloadFilename(title));
      setStatus("saved");
    } catch {
      setStatus("failed");
    }
  };

  const copy = async () => {
    setStatus("working");

    try {
      // Safari では、クリックの直後に ClipboardItem を渡さないと書き込めない。画像は Promise のまま渡す。
      await navigator.clipboard.write([new ClipboardItem({ "image/png": render() })]);
      setStatus("copied");
    } catch {
      setStatus("failed");
    }
  };

  const copyMarkdown = async () => {
    try {
      await copyText(toMermaidMarkdownCodeBlock(mermaidCode ?? ""), navigator.clipboard);
      setStatus("codeCopied");
    } catch {
      setStatus("codeFailed");
    }
  };

  return {
    copy,
    /** Mermaid のコードを、Markdown のコードブロックでコピーする。コードを渡していない画面では undefined。 */
    copyMarkdown: mermaidCode === undefined ? undefined : copyMarkdown,
    isWorking: status === "working",
    message: statusLabels[status],
    save,
  };
}

/** 選択を外したあとの表示が描かれるまで待つ。 */
function waitForPaint(): Promise<void> {
  return new Promise((resolve) => {
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        resolve();
      });
    });
  });
}

function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.download = filename;
  anchor.href = url;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  globalThis.setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 0);
}
