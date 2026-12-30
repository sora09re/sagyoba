const numericEntityPattern = /ﬂ°°(\d+)¶ß/gu;
const namedEntityPattern = /ﬂ°(\w+)¶ß/gu;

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

/** Mermaid が HTML として持つ文字を、改行を含む普通の文字にする。 */
export function toPlainText(value: string): string {
  const html = value.replaceAll(/<br\s*\/?\s*>/giu, "\n");
  return decodeMermaidText(
    new DOMParser().parseFromString(html, "text/html").body.textContent ?? "",
  );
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
