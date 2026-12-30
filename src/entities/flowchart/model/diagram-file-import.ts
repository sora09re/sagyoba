import { toBlankDiagram } from "./blank-diagram-import";
import { importDiagramMermaid } from "./diagram-import";
import { importDiffDocument } from "./diff-document";
import { importHtmlDocument } from "./html-document";
import { importMarkdownDocument } from "./markdown-document";
import { importTableDocument } from "./table-document";
import { toMermaidCode } from "./mermaid-import-parser";
import type { StudioFile } from "./types";

/**
 * 同期するファイルを図にする。まだ何も置いていない図（図の種類の行だけ）も、空の図として読む。
 * 画面で作ったばかりの図や、中身をすべて消した図が、読めないファイルにならないようにする。
 */
export function importDiagramFile(text: string, name: string): Promise<StudioFile> {
  if (name.endsWith(".md")) return Promise.resolve(importMarkdownDocument(text));
  if (name.endsWith(".html")) return Promise.resolve(importHtmlDocument(text));
  if (name.endsWith(".diff")) return Promise.resolve(importDiffDocument(text));
  if (name.endsWith(".tsv")) return Promise.resolve(importTableDocument(text));
  const blank = toBlankDiagram(toMermaidCode(text));
  return blank === undefined ? importDiagramMermaid(text) : Promise.resolve(blank);
}
