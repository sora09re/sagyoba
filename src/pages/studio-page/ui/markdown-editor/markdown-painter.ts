import type { EditorState } from "@codemirror/state";
import type { Decoration } from "@codemirror/view";
import type { RenderedBlocks } from "../../../../shared/ui/markdown-preview";

export type MarkdownPainter = {
  readonly add: (decoration: Decoration, from: number, to?: number) => void;
  readonly addAtomic: (decoration: Decoration, from: number, to: number) => void;
  readonly blocks: RenderedBlocks;
  readonly isEditing: (from: number, to: number) => boolean;
  readonly state: EditorState;
};
