import { t } from "../../shared/lib/i18n";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import xyflowCss from "@xyflow/react/dist/style.css?inline";
import { applyClassPositions, importClassMermaid } from "../../entities/class-diagram";
import { importFlowchartMermaid } from "../../entities/flowchart";
import { studioPageCss } from "../../pages/studio-page";
import atlasCanvasCss from "./atlas-canvas.css?inline";
import { AtlasCanvasView } from "./atlas-canvas-view";
import { AtlasClassCanvasView } from "./atlas-class-canvas-view";
import { createDraftStorage, type DraftStorage } from "./draft-storage";
import { applyDraftPositions } from "./move-nodes";

const diagramSelector = "pre.atlas-diagram";
const shadowCss = [xyflowCss, studioPageCss, atlasCanvasCss].join("\n");

/**
 * ページの `<pre class="atlas-diagram">` を探し、それぞれを動かせる図に置き換える。
 * 図は Shadow DOM の中に描き、ページの CSS と図の CSS が互いに影響しないようにする。
 * 読み込めない図は `<pre>` をそのまま残し、すぐ後ろに理由を書く。
 */
export function mountAtlasDiagrams(root: ParentNode = document): void {
  for (const pre of root.querySelectorAll<HTMLElement>(diagramSelector)) {
    if (pre.dataset.atlasCanvas !== undefined) continue;
    pre.dataset.atlasCanvas = "loading";
    void mountDiagram(pre);
  }
}

async function mountDiagram(pre: HTMLElement): Promise<void> {
  const source = readDiagramSource(pre);

  try {
    const draftStorage = createDraftStorage(source);
    const view = await createView(source, draftStorage);
    const host = createHost(pre);
    const container = document.createElement("div");
    container.className = "atlas-canvas-root";
    host.shadowRoot?.append(container);
    pre.replaceWith(host);
    createRoot(container).render(<StrictMode>{view}</StrictMode>);
  } catch (error) {
    pre.dataset.atlasCanvas = "error";
    pre.after(createErrorMessage(error));
    console.error(error);
  }
}

/** 図の種類（最初の行）で、flowchart とクラス図のどちらの図にするかを決める。 */
async function createView(source: string, draftStorage: DraftStorage) {
  const draftPositions = draftStorage.read();
  const common = { draftStorage, initialHasDraft: draftPositions !== undefined, source };
  if (readDiagramKeyword(source) === "classDiagram") {
    const sourceDiagram = await importClassMermaid(source);
    return (
      <AtlasClassCanvasView
        {...common}
        initialDiagram={
          draftPositions === undefined
            ? sourceDiagram
            : applyClassPositions(sourceDiagram, draftPositions)
        }
        sourceDiagram={sourceDiagram}
      />
    );
  }
  const sourceDiagram = await importFlowchartMermaid(source);
  return (
    <AtlasCanvasView
      {...common}
      initialDiagram={
        draftPositions === undefined
          ? sourceDiagram
          : applyDraftPositions(sourceDiagram, draftPositions)
      }
      sourceDiagram={sourceDiagram}
    />
  );
}

/** 最初の図の行の1語目（flowchart、classDiagram など）。フロントマター、空行、%% の行は飛ばす。 */
function readDiagramKeyword(source: string): string | undefined {
  const lines = source
    .replace(/^\s*```(?:mermaid)?[^\n]*\n/u, "")
    .replace(/^\s*---\n[\s\S]*?\n---\s*\n/u, "")
    .split(/\r?\n/u)
    .map((line) => line.trim());
  return lines.find((line) => line !== "" && !line.startsWith("%%"))?.split(/\s/u)[0];
}

/**
 * `<pre>` に書かれた Mermaid を読む。ラベルの `<br/>` を `&lt;br/&gt;` と書かなくても読めるように、
 * HTML の要素になった `<br>` は `<br/>`（design-atlas の書き方）に戻す。textContent では消えてしまう。
 * 文字の部分は、`&lt;` などが元の文字に戻ったテキストをそのまま使う。
 */
function readDiagramSource(pre: HTMLElement): string {
  return [...pre.childNodes].map((node) => toSourceText(node)).join("");
}

function toSourceText(node: ChildNode): string {
  if (node instanceof HTMLBRElement) return "<br/>";
  if (node instanceof Element) return node.outerHTML;
  return node instanceof Text ? node.data : "";
}

function createHost(pre: HTMLElement): HTMLElement {
  const host = document.createElement("div");
  host.className = "atlas-canvas";
  host.dataset.atlasCanvas = "mounted";
  const shadow = host.attachShadow({ mode: "open" });
  const style = document.createElement("style");
  style.textContent = shadowCss;
  shadow.append(style);
  if (pre.id !== "") {
    host.id = pre.id;
  }
  return host;
}

function createErrorMessage(error: unknown): HTMLElement {
  const message = document.createElement("p");
  message.className = "atlas-diagram-error";
  message.textContent = t(
    "図を読み込めませんでした: {0}",
    error instanceof Error ? error.message : String(error),
  );
  return message;
}
