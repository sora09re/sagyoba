import type { TextDiagramPosition } from "../geometry";

/**
 * 図の箱の位置を書くコメント行。例: `%% layout api 400 40`（箱の ID、左上の x、左上の y）。
 * Mermaid は `%%` の行を読み飛ばすので、位置の行があっても普通の Mermaid として描ける。
 * flowchart のノードとクラス図のクラスで同じ書き方を使う。
 */
const layoutCommentPattern = /^\s*%%\s*layout\s+(\S+)\s+(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)\s*$/u;
const fencedCodePattern = /^(\s*```(?:mermaid)?[^\n]*\n)([\s\S]*?)(\n```\s*)$/u;

/** 位置の行に書く1つの箱。 */
export type LayoutCommentItem = {
  readonly id: string;
  readonly position: TextDiagramPosition;
};

/** Mermaid のコードから、位置の行を読む。同じ ID の行が2つあれば、後の行を使う。 */
export function readLayoutComments(code: string): ReadonlyMap<string, TextDiagramPosition> {
  const positions = new Map<string, TextDiagramPosition>();

  for (const line of code.split(/\r?\n/u)) {
    const match = layoutCommentPattern.exec(line);
    if (match !== null) {
      positions.set(match[1], { x: Number(match[2]), y: Number(match[3]) });
    }
  }

  return positions;
}

/**
 * Mermaid のコードの位置の行を、渡した箱の位置で書き直す。
 * 元の位置の行は消し、すべての箱の位置の行をコードの最後（Markdown のコードブロックなら、その中の最後）に足す。
 * それ以外の行は、書き方も含めてそのまま残す。
 */
export function writeLayoutComments(code: string, items: readonly LayoutCommentItem[]): string {
  return replaceCommentLines(
    code,
    layoutCommentPattern,
    items.map(
      (item) =>
        `  %% layout ${item.id} ${Math.round(item.position.x)} ${Math.round(item.position.y)}`,
    ),
  );
}

/** pattern に合う行を消し、代わりの行をコードの最後（コードブロックなら、その中の最後）に足す。 */
export function replaceCommentLines(
  code: string,
  pattern: RegExp,
  lines: readonly string[],
): string {
  const fenced = fencedCodePattern.exec(code);
  const body = fenced === null ? code : fenced[2];
  const keptLines = body
    .split(/\r?\n/u)
    .filter((line) => !pattern.test(line))
    .join("\n")
    .trimEnd();
  const nextBody = [keptLines, ...lines].join("\n");

  return fenced === null ? `${nextBody}\n` : `${fenced[1]}${nextBody}${fenced[3]}`;
}
