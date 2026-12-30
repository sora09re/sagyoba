import type { EditorState } from "@codemirror/state";
import type { Decoration } from "@codemirror/view";
import type { RenderedBlocks } from "./rendered-blocks";

export type MarkdownPainter = {
  readonly add: (decoration: Decoration, from: number, to?: number) => void;
  readonly addAtomic: (decoration: Decoration, from: number, to: number) => void;
  readonly blocks: RenderedBlocks;
  /** カーソルがここにあれば、Markdown の記号を出す。 */
  readonly isEditing: (from: number, to: number) => boolean;
  readonly state: EditorState;
};
