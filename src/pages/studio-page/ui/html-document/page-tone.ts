import type { MantineColorScheme } from "@mantine/core";

/** 枠とページの両方に付ける。html-document.css と、下の mediaStyle が使う。 */
const toneAttribute = "data-app-tone";

/** ページを読む間だけ transition を止める。止めないと、配色を替えたときに替わる前の色が読める。 */
const readingStyle = `:root[${toneAttribute}="reading"],
:root[${toneAttribute}="reading"] body {
  transition: none !important;
}`;

const svgUrl = "data:image/svg";
const media = `:root[${toneAttribute}="inverted"] :is(img, image, video):not([src^="${svgUrl}" i], [href^="${svgUrl}" i])`;

/**
 * 反転したページの中で、写真や画面の画像を元の色に戻す。SVG の画像は図なので、ページと一緒に反転させる。
 * 透けた画像の黒い文字が読めるよう、背景を書いていなければ白を敷く。
 */
const mediaStyle = `${media} {
  filter: invert(1) hue-rotate(180deg) !important;
}
:where(${media}) {
  background-color: #fff;
}`;

export const toneStyle = `${readingStyle}\n${mediaStyle}`;

/** 暗い配色なのに明るいままのページを、反転して暗くする。枠の color-scheme を替えた後に呼ぶ。 */
export function matchTone(page: Document, scheme: Exclude<MantineColorScheme, "auto">): void {
  const root = page.documentElement;
  root.setAttribute(toneAttribute, "reading");
  const tone = scheme === "dark" && paintsLight(page) ? "inverted" : "as-is";
  root.setAttribute(toneAttribute, tone);
  page.defaultView?.frameElement?.setAttribute(toneAttribute, tone);
}

/** 背景の色で決める。背景に色がないか、グラデーションなら、文字が暗いページを明るいとみなす。 */
function paintsLight(page: Document): boolean {
  const body = getComputedStyle(page.body);
  const root = getComputedStyle(page.documentElement);
  const background = [body, root]
    .map(({ backgroundColor }) => readColor(backgroundColor))
    .find(({ isSeeThrough }) => !isSeeThrough);
  return background?.isLight ?? !readColor(body.color).isLight;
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
