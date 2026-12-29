const forbiddenFilenameCharacters = '<>:"/\\|?*';

/** 図の名前から、PNG のファイル名を作る。 */
export function toMermaidDownloadFilename(title: string): string {
  const safeTitle = title
    .trim()
    .split("")
    .map((character) => sanitizeFilenameCharacter(character))
    .join("")
    .replaceAll(/[. ]+$/gu, "")
    .slice(0, 80);

  return `${safeTitle || "mermaid-diagram"}.png`;
}

function sanitizeFilenameCharacter(character: string): string {
  if ((character.codePointAt(0) ?? 0) < 32) {
    return "-";
  }

  return forbiddenFilenameCharacters.includes(character) ? "-" : character;
}
