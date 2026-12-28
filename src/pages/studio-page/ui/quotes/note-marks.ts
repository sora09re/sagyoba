import { StateEffect, StateField } from "@codemirror/state";
import { Decoration, type DecorationSet, EditorView } from "@codemirror/view";
import type { CommentedText } from "../../../../shared/ui/comment-ports";
import { findNoteQuote } from "./find-note-quote";
import { createCommentButton } from "./note-comment-button";

const commentsChanged = StateEffect.define<readonly CommentedText[]>();

type CommentMarks = {
  readonly comments: readonly CommentedText[];
  readonly decorations: DecorationSet;
};

/** コメントの付いた文の、目印。 */
export const commentedText = StateField.define<CommentMarks>({
  create: () => ({ comments: [], decorations: Decoration.none }),
  provide: (field) => EditorView.decorations.from(field, ({ decorations }) => decorations),
  update: (value, transaction) => {
    let { comments } = value;
    for (const effect of transaction.effects) {
      if (effect.is(commentsChanged)) comments = effect.value;
    }
    if (comments === value.comments && !transaction.docChanged) return value;
    return { comments, decorations: toMarks(comments, transaction.state.sliceDoc()) };
  },
});

function toMarks(comments: readonly CommentedText[], text: string): DecorationSet {
  const ranges = comments.flatMap(({ id, ...quoted }) => {
    const from = findNoteQuote(text, quoted);
    if (from === -1) return [];
    const to = from + quoted.quote.length;
    const attributes: Record<string, string> = id === undefined ? {} : { "data-comment-id": id };
    const mark = Decoration.mark({ attributes, class: "note-commented" }).range(from, to);
    if (id === undefined) return [mark];
    const button = Decoration.widget({ side: 1, widget: createCommentButton(id) });
    return [mark, button.range(to)];
  });
  return Decoration.set(ranges, true);
}

export function showCommentedText(view: EditorView, comments: readonly CommentedText[]): void {
  const shown = view.state.field(commentedText).comments;
  if (JSON.stringify(shown) === JSON.stringify(comments)) return;
  view.dispatch({ effects: commentsChanged.of(comments) });
}
