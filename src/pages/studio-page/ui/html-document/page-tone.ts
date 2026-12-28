import { coverAroundMedia } from "./page-cover";
import type { MantineColorScheme } from "@mantine/core";

const toneAttribute = "data-app-tone";

/** ページを読む間だけ transition を止める。止めないと、配色を替えたときに替わる前の色が読める。 */
export const readingStyle = `:root[${toneAttribute}="reading"],
:root[${toneAttribute}="reading"] body {
  transition: none !important;
}`;

/** 返した関数を呼ぶと、ページに重ねた覆いを外す。 */
export function matchTone(
  page: Document,
  scheme: Exclude<MantineColorScheme, "auto">,
): (() => void) | undefined {
  const frame = page.defaultView?.frameElement;
  if (!(frame instanceof HTMLIFrameElement)) return undefined;
  frame.style.colorScheme = scheme;
  const root = page.documentElement;
  root.setAttribute(toneAttribute, "reading");
  const isInverted = scheme === "dark" && paintsLight(page);
  root.setAttribute(toneAttribute, "as-is");
  const uncover = isInverted ? coverAroundMedia(page) : undefined;
  frame.setAttribute(toneAttribute, isInverted && uncover === undefined ? "inverted" : "as-is");
  return uncover;
}

function paintsLight(page: Document): boolean {
  const body = getComputedStyle(page.body);
  const root = getComputedStyle(page.documentElement);
  const background = [body, root]
    .map(({ backgroundColor }) => readColor(backgroundColor))
    .find(({ isSeeThrough }) => !isSeeThrough);
  return background?.isLight ?? hasDarkText(body);
}

function hasDarkText({ color }: CSSStyleDeclaration): boolean {
  return !readColor(color).isLight;
}

/** 色は oklch() などでも書けるので、1点だけ塗って読む。 */
function readColor(color: string): { readonly isLight: boolean; readonly isSeeThrough: boolean } {
  const canvas = document.createElement("canvas");
  canvas.width = 1;
  canvas.height = 1;
  const context = canvas.getContext("2d");
  if (context === null) return { isLight: false, isSeeThrough: true };
  context.fillStyle = color;
  context.fillRect(0, 0, 1, 1);
  const [red, green, blue, alpha] = context.getImageData(0, 0, 1, 1).data;
  return {
    isLight: red * 0.299 + green * 0.587 + blue * 0.114 > 127,
    isSeeThrough: alpha < 128,
  };
}
