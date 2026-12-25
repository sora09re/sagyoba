const numericEntityPattern = /ﬂ°°(\d+)¶ß/gu;
const namedEntityPattern = /ﬂ°(\w+)¶ß/gu;
const lineBreakTagPattern = /<br\s*\/?\s*>/giu;

/** Mermaid のラベルの改行（`<br>`、`<br/>`、`<br />`）を、図の文字の改行にする。 */
export function fromLineBreakTags(text: string): string {
  return text.replaceAll(lineBreakTagPattern, "\n");
}

/** 図の文字の改行を、Mermaid のラベルの改行にする。 */
export function toLineBreakTags(text: string): string {
  return text.replaceAll("\n", "<br/>");
}

/** Mermaid が文の区切りや記号として読む「#」と「;」を、文字のまま表示される書き方にする。 */
export function escapeMermaidText(text: string): string {
  return text.replaceAll(/[#;]/gu, (character) => `#${character.codePointAt(0)};`);
}

/** Mermaid のパーサーが、読む前に置き換えた記号（`#35;` や `#quot;`）を、もとの文字に戻す。 */
export function decodeMermaidText(text: string): string {
  return text
    .replaceAll(numericEntityPattern, (_match, code: string) => String.fromCodePoint(Number(code)))
    .replaceAll(namedEntityPattern, (_match, name: string) => toNamedCharacter(name));
}

function toNamedCharacter(name: string): string {
  const entity = `&${name};`;
  return new DOMParser().parseFromString(entity, "text/html").body.textContent ?? entity;
}

/** 二重引用符で囲む文字。 */
export function escapeQuotedText(text: string): string {
  return escapeMermaidText(text.replaceAll("\n", " ").replaceAll('"', "'"));
}

/** Mermaid が HTML のタグとして読んで消す `<T>` を、文字のまま残す。 */
export function escapeHtmlTags(text: string): string {
  return text.replaceAll("<", "#lt;");
}
