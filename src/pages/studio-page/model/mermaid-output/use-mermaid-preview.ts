import { t } from "@/shared/lib/i18n";
import { useComputedColorScheme } from "@mantine/core";
import { useEffect, useId, useRef, useState } from "react";
import { toMermaidThemeVariables } from "./mermaid-theme";

type MermaidPreviewStatus = "empty" | "error" | "loading" | "ready";

type MermaidPreviewState = {
  readonly error: string;
  readonly status: MermaidPreviewStatus;
  readonly svg: string;
};

type MermaidPreviewResult = MermaidPreviewState & {
  readonly mermaidCode: string;
};

const emptyPreview: MermaidPreviewState = {
  error: "",
  status: "empty",
  svg: "",
};

const loadingPreview: MermaidPreviewState = {
  error: "",
  status: "loading",
  svg: "",
};
const noCleanup = () => {};

export function useMermaidPreview(mermaidCode: string) {
  const baseId = useId().replaceAll(":", "-");
  const colorScheme = useComputedColorScheme("light", { getInitialValueInEffect: true });
  const renderCountRef = useRef(0);
  const [preview, setPreview] = useState<MermaidPreviewResult>({
    ...emptyPreview,
    mermaidCode: "",
  });
  const isEmptyPreview = mermaidCode.trim() === "";

  useEffect(() => {
    if (isEmptyPreview) {
      return noCleanup;
    }

    let isCurrentRender = true;
    renderCountRef.current += 1;

    renderMermaid(`${baseId}-${renderCountRef.current}`, mermaidCode, colorScheme)
      .then((svg) => {
        if (isCurrentRender) {
          setPreview({ error: "", mermaidCode, status: "ready", svg });
        }
      })
      .catch((error: unknown) => {
        if (isCurrentRender) {
          setPreview({ error: getErrorMessage(error), mermaidCode, status: "error", svg: "" });
        }
      });

    return () => {
      isCurrentRender = false;
    };
  }, [baseId, colorScheme, isEmptyPreview, mermaidCode]);

  if (isEmptyPreview) {
    return emptyPreview;
  }

  return preview.mermaidCode === mermaidCode ? preview : loadingPreview;
}

async function renderMermaid(renderId: string, mermaidCode: string, colorScheme: "dark" | "light") {
  const { default: mermaid } = await import("mermaid");

  mermaid.initialize({
    securityLevel: "strict",
    startOnLoad: false,
    theme: "base",
    themeVariables: toMermaidThemeVariables(colorScheme),
  });

  const { svg } = await mermaid.render(renderId, mermaidCode);

  return svg;
}

function getErrorMessage(error: unknown) {
  if (error instanceof Error) {
    return error.message;
  }

  return t("プレビューを描画できませんでした。");
}
