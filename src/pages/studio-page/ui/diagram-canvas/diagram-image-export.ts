import { t } from "../../../../shared/lib/i18n";
import { keepSingleLines, markSingleLineTexts } from "./diagram-image-single-line";

/**
 * キャンバスに今描いている図を、そのまま PNG にするための入力。
 * React Flow 公式の例（https://reactflow.dev/examples/misc/download-image）と同じく、
 * 拡大と移動をしている層を写し、その層の transform だけを「図全体が原寸で収まる位置」に置き換える。
 */
export type DiagramImageSource = {
  /** 拡大と移動をしている層。React Flow では .react-flow__viewport。 */
  readonly layer: HTMLElement;
  /** 図の範囲を決める要素。ノード、線、ラベル、グループの枠など。 */
  readonly itemSelector: string;
  /** 画像に入れない要素（選択の操作、追加ボタン、接続点など）。 */
  readonly excludeSelector?: string;
};

/** React Flow のキャンバスで、どの図でも画像に入れない操作の部品。 */
const reactFlowExcludes = [
  ".react-flow__handle",
  ".react-flow__edge-interaction",
  ".react-flow__nodesselection",
  ".react-flow__selection",
];

/**
 * React Flow のキャンバスの画像の入力。図の範囲はノード、線と、図ごとのラベルなどで決める。
 */
export function toReactFlowImageSource(
  canvas: HTMLElement | null,
  {
    excludes = [],
    items,
  }: {
    readonly excludes?: readonly string[];
    readonly items: readonly string[];
  },
): DiagramImageSource | undefined {
  const layer = canvas?.querySelector<HTMLElement>(".react-flow__viewport");

  if (canvas === null || layer === null || layer === undefined) {
    return undefined;
  }

  return {
    excludeSelector: [...reactFlowExcludes, ...excludes].join(", "),
    itemSelector: [".react-flow__edge-path", ...items].join(", "),
    layer,
  };
}

/** 自前で拡大と移動をしている層（クラス図、ER 図など）の画像の入力。 */
export function toLayerImageSource(
  layer: HTMLElement | null,
  { excludes, items }: { readonly excludes: readonly string[]; readonly items: readonly string[] },
): DiagramImageSource | undefined {
  return layer === null
    ? undefined
    : { excludeSelector: excludes.join(", "), itemSelector: items.join(", "), layer };
}

type Bounds = {
  readonly height: number;
  readonly width: number;
  readonly x: number;
  readonly y: number;
};

const imagePadding = 32;
/** Retina でも鮮明に見える倍率。画面の倍率がもっと高ければそれに合わせる。 */
const minimumScale = 2;
/** Safari の canvas の上限（約 1,670 万画素）を超えないようにする。 */
const maximumPixels = 16_000_000;
const maximumSide = 16_384;

/**
 * 画像にする間だけ、層に付けるクラス。編集用の入力欄を隠し、表示用の見た目に切り替える CSS に使う
 * （例: ER 図の属性の行）。写すライブラリは元の要素の計算済みのスタイルを写すため、元の層に付ける。
 */
const imageCaptureClassName = "is-image-capture";

export async function renderDiagramImage(source: DiagramImageSource): Promise<Blob> {
  source.layer.classList.add(imageCaptureClassName);

  try {
    return await renderCapturedDiagram(source);
  } finally {
    source.layer.classList.remove(imageCaptureClassName);
  }
}

async function renderCapturedDiagram(source: DiagramImageSource): Promise<Blob> {
  // 画像にするときだけ使うので、最初の表示では読み込まない。
  const { domToCanvas } = await import("modern-screenshot");
  const bounds = measureDiagramBounds(source);

  if (bounds === undefined) {
    throw new Error(t("画像にする図がありません。"));
  }

  const backgroundColor = resolveCanvasBackground(source.layer);
  const width = bounds.width + imagePadding * 2;
  const height = bounds.height + imagePadding * 2;
  const scale = resolveImageScale(width, height);
  const restoreOverflow = markVisibleOverflowSvgs(source.layer);
  const restoreSingleLines = markSingleLineTexts(source.layer);
  const diagramCanvas = await domToCanvas(source.layer, {
    backgroundColor,
    filter: toExcludeFilter(source.excludeSelector),
    font: false,
    height,
    onCloneNode: (cloned) => {
      restoreVisibleOverflow(cloned);
      keepSingleLines(cloned);
    },
    scale,
    style: {
      height: `${height}px`,
      transform: `translate(${imagePadding - bounds.x}px, ${imagePadding - bounds.y}px) scale(1)`,
      transformOrigin: "0 0",
      width: `${width}px`,
    },
    width,
  }).finally(() => {
    restoreOverflow();
    restoreSingleLines();
  });
  const output = createOutputCanvas(width, height, scale, backgroundColor);
  output.context.drawImage(diagramCanvas, 0, 0);

  return toPngBlob(output.canvas);
}

function createOutputCanvas(
  width: number,
  height: number,
  scale: number,
  backgroundColor: string,
): { readonly canvas: HTMLCanvasElement; readonly context: CanvasRenderingContext2D } {
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  const context = canvas.getContext("2d");

  if (context === null) {
    throw new Error(t("PNG を描画できませんでした。"));
  }

  context.fillStyle = backgroundColor;
  context.fillRect(0, 0, canvas.width, canvas.height);
  return { canvas, context };
}

const visibleOverflowAttribute = "data-image-overflow-visible";

/**
 * はみ出しを見せている SVG に印を付ける。React Flow の線は、大きさのない SVG からはみ出して描く。
 * modern-screenshot は overflow: visible を既定値として写さないため、画像の中では SVG の外が切れて線が消える。
 * 写したあとに外す関数を返す。
 */
function markVisibleOverflowSvgs(layer: HTMLElement): () => void {
  const marked = [...layer.querySelectorAll("svg")].filter(
    (svg) => getComputedStyle(svg).overflow === "visible",
  );

  for (const svg of marked) svg.setAttribute(visibleOverflowAttribute, "");

  return () => {
    for (const svg of marked) svg.removeAttribute(visibleOverflowAttribute);
  };
}

function restoreVisibleOverflow(cloned: Node): void {
  if (!(cloned instanceof Element)) return;

  for (const svg of cloned.querySelectorAll<SVGSVGElement>(`[${visibleOverflowAttribute}]`)) {
    svg.removeAttribute(visibleOverflowAttribute);
    svg.style.overflow = "visible";
  }
}

/**
 * 図の範囲を、層の中の座標（拡大する前の大きさ）で測る。
 * 画面に見えていない部分も含めて、全部の要素が入る範囲にする。
 */
function measureDiagramBounds({
  excludeSelector,
  itemSelector,
  layer,
}: DiagramImageSource): Bounds | undefined {
  const origin = layer.getBoundingClientRect();
  const zoom = readLayerZoom(layer);
  let minX = Number.POSITIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;

  for (const element of layer.querySelectorAll(itemSelector)) {
    if (excludeSelector !== undefined && element.closest(excludeSelector) !== null) continue;
    const rect = element.getBoundingClientRect();
    if (rect.width === 0 && rect.height === 0) continue;
    minX = Math.min(minX, (rect.left - origin.left) / zoom);
    minY = Math.min(minY, (rect.top - origin.top) / zoom);
    maxX = Math.max(maxX, (rect.right - origin.left) / zoom);
    maxY = Math.max(maxY, (rect.bottom - origin.top) / zoom);
  }

  if (!Number.isFinite(minX)) {
    return undefined;
  }

  return {
    height: Math.ceil(maxY - minY),
    width: Math.ceil(maxX - minX),
    x: Math.floor(minX),
    y: Math.floor(minY),
  };
}

function readLayerZoom(layer: HTMLElement): number {
  const transform = getComputedStyle(layer).transform;

  if (transform === "" || transform === "none") {
    return 1;
  }

  const zoom = new DOMMatrixReadOnly(transform).a;
  return zoom > 0 ? zoom : 1;
}

/** 今のテーマ（ライト・ダーク）のキャンバスの背景の色。 */
function resolveCanvasBackground(element: HTMLElement): string {
  const color = getComputedStyle(element).getPropertyValue("--app-canvas-bg").trim();
  return color === "" ? "#ffffff" : color;
}

function toExcludeFilter(excludeSelector: string | undefined): (node: Node) => boolean {
  return (node) =>
    excludeSelector === undefined || !(node instanceof Element) || !node.matches(excludeSelector);
}

function resolveImageScale(width: number, height: number): number {
  const deviceScale = globalThis.devicePixelRatio > minimumScale ? globalThis.devicePixelRatio : 2;

  return Math.min(
    deviceScale,
    maximumSide / width,
    maximumSide / height,
    Math.sqrt(maximumPixels / (width * height)),
  );
}

function toPngBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob === null) {
        reject(new Error(t("PNG を生成できませんでした。")));
        return;
      }

      resolve(blob);
    }, "image/png");
  });
}
