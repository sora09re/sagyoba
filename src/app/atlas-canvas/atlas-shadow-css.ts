import xyflowCss from "@xyflow/react/dist/style.css?inline";
import { classDiagramCanvasCss } from "../../entities/class-diagram";
import { flowchartCanvasCss } from "../../entities/flowchart";
import { canvasCss } from "../../shared/ui/canvas";
import { panelCss, themeCss } from "../../shared/ui/layout";
import atlasCanvasCss from "./atlas-canvas.css?inline";

export const atlasShadowCss = [
  xyflowCss,
  themeCss,
  panelCss,
  canvasCss,
  flowchartCanvasCss,
  classDiagramCanvasCss,
  atlasCanvasCss,
].join("\n");
