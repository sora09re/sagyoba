import type { EditorView } from "@codemirror/view";
import { CopyCodeButton } from "../../../../shared/ui/copy-button";
import { MarkdownPreview } from "./markdown-preview";
import { NoteImage } from "./note-image";
import { NoteTable } from "./note-table";
import type { RenderedBlock } from "./rendered-blocks";

/** ノートの中に React で描く部品の中身。 */
export function NoteBlock({
  block: { alt, cell, dom, kind, text },
  onOpenFile,
  readView,
}: {
  readonly block: RenderedBlock;
  readonly onOpenFile: (name: string) => boolean;
  readonly readView: () => EditorView | undefined;
}) {
  switch (kind) {
    case "copy":
      return <CopyCodeButton code={text} />;
    case "image":
      return <NoteImage alt={alt} src={text} />;
    case "preview":
      return <MarkdownPreview text={text} onOpenFile={onOpenFile} />;
    case "table":
      return (
        <NoteTable cell={cell} dom={dom} readView={readView} text={text} onOpenFile={onOpenFile} />
      );
  }
}
