import { t } from "@/shared/lib/i18n";
import { useState } from "react";
import { useMermaidPreview } from "../../model/mermaid-output/use-mermaid-preview";

/**
 * ノートの中の Mermaid。書いている途中で読めないあいだは、前の図を出したまま理由を添える。
 * 描き終わるまでは、コードを見せずに場所だけを空けておく。
 */
export function MarkdownDiagram({ code }: { readonly code: string }) {
  const preview = useMermaidPreview(code);
  const [drawn, setDrawn] = useState("");
  if (preview.status === "ready" && preview.svg !== drawn) setDrawn(preview.svg);

  return (
    <div className="markdown-diagram" data-drawing={drawn === "" && preview.status === "loading"}>
      {drawn !== "" && (
        <figure
          aria-label={t("図")}
          className="markdown-diagram-drawing"
          dangerouslySetInnerHTML={{ __html: drawn }}
        />
      )}
      {preview.status === "error" && (
        <p className="markdown-diagram-error">{t("図にできません: {0}", preview.error)}</p>
      )}
      {drawn === "" && preview.status === "error" && <pre>{code}</pre>}
    </div>
  );
}
