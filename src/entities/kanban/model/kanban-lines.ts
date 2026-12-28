export const columnPattern = /^ {0,3}##(?:[ \t]+(?<title>.*?))?(?:[ \t]+#+)?[ \t]*$/u;
export const topHeadingPattern = /^ {0,3}#(?:[ \t]|$)/u;
/** コードの始まり。「```a```」のように同じ行で閉じる文は含めない。 */
const fencePattern = /^\s*(?<mark>`{3,}(?!.*`)|~{3,})/u;
export const itemPattern =
  /^(?<prefix>(?:[-*+]|\d+[.)])(?:[ \t]+\[(?<check>[ xX])\](?=[ \t]|$))?(?:[ \t]+|$))(?<title>.*)$/u;
/** 字下げしなくても、前の項目の続きになる文。 */
export const lazyPattern = /^[^\s#`~<>|=-]/u;

/** 行の役割。text は字下げのない文、continued はカードのメモか、字下げした文か、コードの中。 */
export type LineKind = "blank" | "column" | "continued" | "item" | "text" | "title";

/**
 * カードのメモとコードの中の「##」や「-」は、列やカードにしない。
 * 閉じていないコードは、コードとして読まない。後ろの列とカードが、すべて見えなくなるため。
 */
export function toLineKinds(lines: readonly string[]): readonly LineKind[] {
  const kinds: LineKind[] = [];
  let noteIndent = Number.POSITIVE_INFINITY;
  let fenceEnd = -1;
  for (const [index, line] of lines.entries()) {
    const isCode = index <= fenceEnd;
    const isNote = !isCode && toIndent(line) >= noteIndent;
    if (!isCode && !isNote) fenceEnd = findFenceEnd(lines, index);
    const isInside = line.trim() !== "" && (isCode || isNote);
    const kind = isInside ? "continued" : toLineKind(line);
    noteIndent = toNoteIndent(line, kind, kinds.at(-1), noteIndent);
    kinds.push(kind);
  }
  return kinds;
}

/** この行から始まるコードの最後の行。コードの始まりでないか、閉じていなければ -1。 */
function findFenceEnd(lines: readonly string[], start: number): number {
  const mark = fencePattern.exec(lines[start])?.groups?.mark;
  if (mark === undefined) return -1;
  const indent = toIndent(lines[start]);
  return lines.findIndex((line, index) => {
    const text = line.trim();
    const isMark = text.startsWith(mark) && text.replaceAll(mark[0], "") === "";
    // 字下げの深い印は、後ろのカードのメモにあるコードのもの。
    return index > start && isMark && toIndent(line) <= indent;
  });
}

/** 次の行からは、これより深く字下げした行がカードのメモになる。カードの外なら無限大。 */
function toNoteIndent(
  line: string,
  kind: LineKind,
  previous: LineKind | undefined,
  current: number,
): number {
  if (kind === "item") return toMarkerWidth(line);
  if (kind === "blank" || kind === "continued") return current;
  const isLazyText = kind === "text" && previous !== "blank" && lazyPattern.test(line);
  return isLazyText ? current : Number.POSITIVE_INFINITY;
}

/** 「- 」や「10. 」の幅。メモは、この深さに字下げする。 */
export function toMarkerWidth(item: string): number {
  return (item.trim().split(/\s/u).at(0)?.length ?? 1) + 1;
}

function toIndent(line: string): number {
  const indent = line.slice(0, line.length - line.trimStart().length);
  return indent.replaceAll("\t", "    ").length;
}

function toLineKind(line: string): LineKind {
  if (line.trim() === "") return "blank";
  if (columnPattern.test(line)) return "column";
  if (topHeadingPattern.test(line)) return "title";
  if (itemPattern.test(line)) return "item";
  return /^[ \t]/u.test(line) ? "continued" : "text";
}
