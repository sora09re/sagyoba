import { t } from "../../../shared/lib/i18n";
import type { HtmlDocument } from "./markdown-types";

export const untitledHtmlTitle = t("インポートしたHTML");

const titlePattern = /<title[^>]*>(?<title>[\s\S]*?)<\/title>/iu;
const entities: Readonly<Record<string, string>> = {
  "&#39;": "'",
  "&amp;": "&",
  "&gt;": ">",
  "&lt;": "<",
  "&quot;": '"',
};

/** 同期する .html ファイルを読む。画面では、名前のほかは書き換えない。 */
export function importHtmlDocument(text: string): HtmlDocument {
  const now = new Date().toISOString();
  return {
    createdAt: now,
    id: crypto.randomUUID(),
    text,
    title: readHtmlTitle(text) ?? untitledHtmlTitle,
    type: "html",
    updatedAt: now,
  };
}

/** 名前を変える。名前は title 要素なので、ファイルの文も変わる。なければ足す。 */
export function renameHtmlDocument(document: HtmlDocument, title: string): HtmlDocument {
  const { text } = document;
  const content = `${escapeHtml(title)}</title>`;
  if (titlePattern.test(text)) {
    const renamed = text.replace(
      titlePattern,
      (before) => before.slice(0, before.indexOf(">") + 1) + content,
    );
    return { ...document, text: renamed, title };
  }
  // doctype より前に置くと、古い書き方のページとして表示されてしまう。
  const place = [/<head(?:\s[^>]*)?>/iu, /<html(?:\s[^>]*)?>/iu, /<!doctype[^>]*>/iu]
    .map((pattern) => pattern.exec(text))
    .find((found) => found !== null);
  const index = place === undefined ? 0 : place.index + place[0].length;
  return {
    ...document,
    text: `${text.slice(0, index)}<title>${content}${text.slice(index)}`,
    title,
  };
}

function escapeHtml(text: string): string {
  return text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
}

function readHtmlTitle(text: string): string | undefined {
  const title = titlePattern
    .exec(text)
    ?.groups?.title.replaceAll(/&(?:#39|amp|gt|lt|quot);/gu, (entity) => entities[entity])
    .replaceAll(/\s+/gu, " ")
    .trim();
  return title === "" ? undefined : title;
}
