import type { EditorState } from "@codemirror/state";
import { Decoration } from "@codemirror/view";
import type { SyntaxNodeRef } from "@lezer/common";
import { readCodeTokens } from "./code-tokens";
import { readListDepth, readListLine } from "./list-line";
import {
  createCheckbox,
  createCopyButton,
  createImage,
  createListMark,
  createRendered,
} from "./note-widgets";
import { paintTable } from "./paint-table";
import type { RenderedBlocks } from "./rendered-blocks";

export type MarkdownPainter = {
  readonly add: (decoration: Decoration, from: number, to?: number) => void;
  readonly addAtomic: (decoration: Decoration, from: number, to: number) => void;
  readonly blocks: RenderedBlocks;
  /** カーソルがここにあれば、Markdown の記号を出す。 */
  readonly isEditing: (from: number, to: number) => boolean;
  readonly state: EditorState;
};

/** 中の要素を見なくてよければ false を返す。 */
type PaintNode = (painter: MarkdownPainter, node: SyntaxNodeRef) => boolean;

const hidden = Decoration.replace({});
const frontmatterPattern = /^---\n(?:[\s\S]*?\n)?---(?=\n|$)/u;

const paintByName: Readonly<Partial<Record<string, PaintNode>>> = {
  Autolink: (painter, node) => {
    const { from, to } = node;
    if (!painter.isEditing(from, to)) {
      painter.add(hidden, from, from + 1);
      painter.add(hidden, to - 1, to);
    }
    paintLink(painter, from + 1, to - 1, painter.state.sliceDoc(from + 1, to - 1));
    return false;
  },
  Blockquote: (painter, node) => {
    addLines(painter, node, "note-quote");
    return true;
  },
  CodeBlock: (painter, node) => {
    addLines(painter, node, "note-code");
    addCopyButton(painter, node);
    return false;
  },
  CodeMark: (painter, node) => {
    if (node.node.parent?.name === "InlineCode") hideInParent(painter, node);
    return false;
  },
  CommentBlock: paintMuted,
  Emphasis: paintText("note-emphasis"),
  EmphasisMark: hideInParent,
  Escape: (painter, { from, to }) => {
    if (!painter.isEditing(from, to)) painter.add(hidden, from, from + 1);
    return false;
  },
  FencedCode: paintFencedCode,
  HTMLBlock: paintMuted,
  HeaderMark: paintHeaderMark,
  HorizontalRule: (painter, { from, to }) => {
    if (painter.isEditing(from, to)) return false;
    painter.add(Decoration.line({ class: "note-rule" }), painter.state.doc.lineAt(from).from);
    painter.add(hidden, from, to);
    return false;
  },
  Image: paintImage,
  InlineCode: paintText("note-inline-code"),
  Link: paintNamedLink,
  ListItem: paintListItem,
  QuoteMark: (painter, { from, to }) => {
    const line = painter.state.doc.lineAt(from);
    const end = painter.state.sliceDoc(to, to + 1) === " " ? to + 1 : to;
    if (!painter.isEditing(line.from, line.to)) painter.add(hidden, from, end);
    return false;
  },
  Strikethrough: paintText("note-strikethrough"),
  StrikethroughMark: hideInParent,
  StrongEmphasis: paintText("note-strong"),
  Table: (painter, node) => {
    if (paintTable(painter, node)) return false;
    addLines(painter, node, "note-table-source");
    return false;
  },
  URL: (painter, { from, node, to }) => {
    // リンクと画像の中の URL は、そちらで読む。
    if (node.parent?.name !== "Link" && node.parent?.name !== "Image") {
      paintLink(painter, from, to, painter.state.sliceDoc(from, to));
    }
    return false;
  },
};

export function paintNode(painter: MarkdownPainter, node: SyntaxNodeRef): boolean {
  const heading = /^(?:ATX|Setext)Heading(?<level>[1-6])$/u.exec(node.name)?.groups?.level;
  if (heading !== undefined) {
    painter.add(
      Decoration.line({
        attributes: { "aria-level": heading, role: "heading" },
        class: `note-heading note-heading-${heading}`,
      }),
      painter.state.doc.lineAt(node.from).from,
    );
  }
  return paintByName[node.name]?.(painter, node) ?? true;
}

/** ファイルの先頭の設定（---で囲んだ所）は、控えめに出す。終わりの位置を返す。 */
export function readFrontmatterEnd(painter: MarkdownPainter): number {
  const { state } = painter;
  const matched = frontmatterPattern.exec(state.sliceDoc())?.[0];
  if (matched === undefined) return 0;
  addLines(painter, { from: 0, to: matched.length }, "note-muted");
  return matched.length;
}

function addLines(
  { add, state }: MarkdownPainter,
  { from, to }: { readonly from: number; readonly to: number },
  className: string,
) {
  const decoration = Decoration.line({ class: className });
  const last = state.doc.lineAt(to).number;
  for (let number = state.doc.lineAt(from).number; number <= last; number += 1) {
    add(decoration, state.doc.line(number).from);
  }
}

function paintText(className: string): PaintNode {
  const decoration = Decoration.mark({ class: className });
  return (painter, { from, to }) => {
    painter.add(decoration, from, to);
    return true;
  };
}

function paintMuted(painter: MarkdownPainter, node: SyntaxNodeRef): boolean {
  addLines(painter, node, "note-muted");
  return false;
}

function hideInParent(painter: MarkdownPainter, { from, node, to }: SyntaxNodeRef): boolean {
  const { parent } = node;
  if (parent !== null && !painter.isEditing(parent.from, parent.to)) painter.add(hidden, from, to);
  return false;
}

/** 見出しの # と、そのとなりの空白。下線で書いた見出しは、下線の文字を隠す。 */
function paintHeaderMark(painter: MarkdownPainter, { from, node, to }: SyntaxNodeRef): boolean {
  const { parent } = node;
  if (parent === null || painter.isEditing(parent.from, parent.to)) return false;
  if (from === parent.from) {
    const space = /^[ \t]*/u.exec(painter.state.sliceDoc(to, parent.to))?.[0].length ?? 0;
    painter.add(hidden, from, to + space);
    return false;
  }
  const space = /[ \t]*$/u.exec(painter.state.sliceDoc(parent.from, from))?.[0].length ?? 0;
  painter.add(hidden, from - space, to);
  return false;
}

function paintLink({ add }: MarkdownPainter, from: number, to: number, href: string) {
  if (from >= to) return;
  const attributes = { class: "note-link", href: toLinkHref(href) };
  add(Decoration.mark({ attributes, tagName: "a" }), from, to);
}

/** 「www.」で始まるリンクと、メールのアドレス。 */
function toLinkHref(href: string): string {
  if (/^www\./iu.test(href)) return `https://${href}`;
  return /^[^\s/:@]+@[^\s/:@]+$/u.test(href) ? `mailto:${href}` : href;
}

function paintNamedLink(painter: MarkdownPainter, { from, node, to }: SyntaxNodeRef): boolean {
  const url = node.getChild("URL");
  const labelEnd = node.getChildren("LinkMark").at(1)?.from;
  if (url === null || labelEnd === undefined) return true;
  const href = painter.state.sliceDoc(url.from, url.to).replace(/^<(?<url>.*)>$/u, "$<url>");
  paintLink(painter, from + 1, labelEnd, href);
  if (painter.isEditing(from, to) || from + 1 === labelEnd) return true;
  painter.add(hidden, from, from + 1);
  painter.add(hidden, labelEnd, to);
  return true;
}

function paintImage(painter: MarkdownPainter, { from, node, to }: SyntaxNodeRef): boolean {
  const url = node.getChild("URL");
  const altEnd = node.getChildren("LinkMark").at(1)?.from;
  if (url === null || altEnd === undefined || painter.isEditing(from, to)) return false;
  const { blocks, state } = painter;
  const source = state.sliceDoc(url.from, url.to);
  const widget = createImage(blocks, source, state.sliceDoc(from + 2, altEnd));
  painter.add(Decoration.replace({ widget }), from, to);
  return false;
}

function paintRendered(
  { add, blocks, state }: MarkdownPainter,
  { from, to }: { readonly from: number; readonly to: number },
): false {
  const start = state.doc.lineAt(from).from;
  const end = state.doc.lineAt(to).to;
  const widget = createRendered(blocks, state.sliceDoc(start, end));
  add(Decoration.replace({ block: true, widget }), start, end);
  return false;
}

/** コードは色を付ける。Mermaid は図にし、書いているあいだはコードの下に図を出す。 */
function paintFencedCode(painter: MarkdownPainter, ref: SyntaxNodeRef): boolean {
  const { from, node, to } = ref;
  const { add, blocks, state } = painter;
  const isEditing = painter.isEditing(from, to);
  const language = readCodeLanguage(painter, ref);
  const isDiagram = language === "mermaid" && node.parent?.name === "Document";
  if (isDiagram && !isEditing) return paintRendered(painter, ref);

  paintCode(painter, ref, language);
  if (isDiagram) {
    const widget = createRendered(blocks, state.sliceDoc(from, to));
    add(Decoration.widget({ block: true, side: 1, widget }), state.doc.lineAt(to).to);
  }
  if (!isEditing) hideFences(painter, ref);
  return false;
}

function readCodeLanguage({ state }: MarkdownPainter, { node }: SyntaxNodeRef): string {
  const info = node.getChild("CodeInfo");
  return info === null ? "" : (state.sliceDoc(info.from, info.to).split(/\s/u).at(0) ?? "");
}

function paintCode(painter: MarkdownPainter, ref: SyntaxNodeRef, language: string) {
  addLines(painter, ref, "note-code");
  addCopyButton(painter, ref);
  for (const code of ref.node.getChildren("CodeText")) {
    for (const { className, from, to } of readCodeTokens(
      painter.state.sliceDoc(code.from, code.to),
      language,
    )) {
      painter.add(Decoration.mark({ class: className }), code.from + from, code.from + to);
    }
  }
}

/** コードの1行目の右端に、コピーのボタンを出す。引用やリストの中の字下げは、コピーに含めない。 */
function addCopyButton(painter: MarkdownPainter, { from, node, to }: SyntaxNodeRef) {
  const { add, blocks, state } = painter;
  const code = node
    .getChildren("CodeText")
    .map((text) => state.sliceDoc(text.from, text.to))
    .join("");
  if (code.trim() === "") return;
  const widget = createCopyButton(blocks, code);
  const first = state.doc.lineAt(from);
  add(Decoration.widget({ side: 1, widget }), first.to);
  // CSS で隣の行を見て決めると、1行目が画面の外に出たときに折り返しが変わり、スクロールの位置がずれる。
  addLines(painter, { from, to: Math.min(first.to + 1, to) }, "note-code-beside-copy");
}

/** ``` の行は、文字だけを隠す。行は、コードの上下の余白として残す。 */
function hideFences({ add, state }: MarkdownPainter, { from, node }: SyntaxNodeRef) {
  for (const mark of node.getChildren("CodeMark")) {
    const line = state.doc.lineAt(mark.from);
    const end = mark.from === from ? line.to : mark.to;
    add(Decoration.line({ class: "note-code-fence" }), line.from);
    add(hidden, mark.from, end);
  }
}

/** リストの印を、点・番号・四角にする。印の中にはカーソルを入れない。 */
function paintListItem(painter: MarkdownPainter, { from, node }: SyntaxNodeRef): boolean {
  const line = painter.state.doc.lineAt(from);
  const item = readListLine(painter.state.sliceDoc(from, line.to));
  if (item === undefined) return true;
  const { check, contentStart, label } = item;
  const isDone = check?.isDone === true;
  const before = painter.state.sliceDoc(line.from, from);
  const start = before.trim() === "" ? line.from : from;
  const content = from + contentStart;
  painter.add(
    Decoration.line({
      attributes: { style: `--note-depth:${readListDepth(node)}` },
      class: isDone ? "note-list note-done" : "note-list",
    }),
    line.from,
  );
  const widget =
    check === undefined
      ? createListMark(label)
      : createCheckbox(isDone, painter.state.sliceDoc(content, line.to).trim());
  painter.addAtomic(Decoration.replace({ widget }), start, content);
  return true;
}
