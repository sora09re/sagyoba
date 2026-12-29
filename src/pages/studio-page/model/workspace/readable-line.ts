/** 一覧で読みやすいよう、行のはじめの記号と、リンクの書き方と、HTML のタグを外す。 */
export function toReadableLine(line: string): string {
  const readable = line
    .replace(/^\s*(?:(?:[-*+]|\d+\.)\s+(?:\[[ xX]\]\s+)?|#+\s+|>\s*)/u, "")
    .replaceAll(/!?\[([^\]]+)\]\([^)]*\)/gu, "$1")
    .replaceAll(/<\/?[a-z][^>]*>/giu, "")
    .replaceAll(/\*\*|`/gu, "")
    .trim();
  return readable === "" ? line.trim() : readable;
}
