const minimumFenceLength = 3;

/**
 * Mermaid のコードを、Markdown にそのまま貼れる ```mermaid のコードブロックにする。
 * コードの中に ``` が含まれるときは、閉じる位置を誤らないよう囲いを長くする。
 */
export function toMermaidMarkdownCodeBlock(mermaidCode: string): string {
  const code = mermaidCode.replace(/\s+$/u, "");

  const longestBacktickRun = Math.max(
    0,
    ...Array.from(code.matchAll(/`+/gu), (match) => match[0].length),
  );
  const fence = "`".repeat(Math.max(minimumFenceLength, longestBacktickRun + 1));

  return `${fence}mermaid\n${code}\n${fence}`;
}
