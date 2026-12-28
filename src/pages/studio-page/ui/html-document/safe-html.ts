import { readingStyle } from "./page-tone";

/** 外へは何も送らず、何も読み込まない。 */
const contentPolicy = [
  "default-src 'none'",
  "font-src data:",
  "img-src data:",
  "media-src data:",
  "style-src 'unsafe-inline'",
].join("; ");

/** プログラムと、別の場所へ移すもの。 */
const removedSelector = "script, base, meta[http-equiv='refresh' i]";
const outsideSelector = [
  "script",
  "iframe",
  "link[rel~='stylesheet' i]",
  ":is(img, source, video, audio)[src]:not([src^='data:' i])",
].join(",");

const commentStyle = `::highlight(commented) {
  background-color: rgb(250 204 21 / 45%);
  text-decoration: underline 2px #ca8a04;
}`;

type SafeHtml = {
  /** 動かないものや、読み込まないものが書かれているか。 */
  readonly hasBlockedParts: boolean;
  readonly html: string;
};

/** AI が作った HTML を、見るだけのものにする。枠の sandbox でもプログラムは止まる。 */
export function toSafeHtml(text: string): SafeHtml {
  const parsed = new DOMParser().parseFromString(text, "text/html");
  const hasBlockedParts = parsed.querySelector(outsideSelector) !== null;
  for (const element of parsed.querySelectorAll(removedSelector)) element.remove();
  const policy = parsed.createElement("meta");
  policy.httpEquiv = "Content-Security-Policy";
  policy.content = contentPolicy;
  const style = parsed.createElement("style");
  style.textContent = `${commentStyle}\n${readingStyle}`;
  parsed.head.prepend(policy);
  parsed.head.append(style);
  const doctype = parsed.doctype === null ? "" : "<!doctype html>";
  return { hasBlockedParts, html: `${doctype}${parsed.documentElement.outerHTML}` };
}
