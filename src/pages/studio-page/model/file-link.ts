const externalPattern = /^(?:https?|mailto):/iu;
const schemePattern = /^[a-z][a-z\d+.-]*:/iu;

/** ブラウザで開くリンク。ほかは、同じフォルダのファイルとみなす。 */
export function isExternalLink(href: string): boolean {
  return schemePattern.test(href);
}

/** 同じフォルダのファイルは画面の中で、ほかの場所は新しいタブで開く。 */
export function openLink(href: string, openFile: (name: string) => boolean): void {
  if (externalPattern.test(href)) window.open(href, "_blank", "noopener,noreferrer");
  else if (!isExternalLink(href) && !href.startsWith("#")) openFile(toLinkedFileName(href));
}

/** リンクが指すファイルの名前。ファイルは移動しても名前で見つかるので、書いてあるフォルダは見ない。 */
export function toLinkedFileName(href: string): string {
  const path = toLinkedFilePath(href);
  return path.slice(path.lastIndexOf("/") + 1);
}

export function toLinkedFilePath(href: string): string {
  const path = href.replace(/[#?].*$/u, "").replace(/^\.\//u, "");
  try {
    return decodeURIComponent(path);
  } catch {
    return path;
  }
}
