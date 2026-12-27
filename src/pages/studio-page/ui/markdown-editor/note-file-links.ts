import {
  acceptCompletion,
  autocompletion,
  closeCompletion,
  type CompletionContext,
  type CompletionResult,
  moveCompletionSelection,
  startCompletion,
} from "@codemirror/autocomplete";
import { syntaxTree } from "@codemirror/language";
import { type EditorState, type Extension, Prec } from "@codemirror/state";
import { type EditorView, keymap } from "@codemirror/view";
import type { SyntaxNode } from "@lezer/common";
import { findLinkedFiles, type LinkedFile, toFileLink } from "../../model/comments/linked-files";
import { toMentionQuery } from "../../model/comments/mention-query";

/** ノートで @ を打つと、ほかのファイルを選んでリンクを入れられる。 */
export function completeFileLinks(readFiles: () => readonly LinkedFile[]): Extension {
  return [
    autocompletion({
      activateOnTypingDelay: 0,
      defaultKeymap: false,
      icons: false,
      interactionDelay: 0,
      override: [(context) => toFileOptions(context, readFiles())],
    }),
    // 一覧が出ているあいだだけ、改行や字下げより先に受け取る。
    Prec.highest(
      keymap.of([
        { key: "ArrowDown", run: moveCompletionSelection(true) },
        { key: "ArrowUp", run: moveCompletionSelection(false) },
        { key: "Enter", run: acceptCompletion },
        { key: "Tab", run: acceptCompletion },
        { key: "Escape", run: closeCompletion },
      ]),
    ),
  ];
}

/** カーソルの所に @ を入れて、一覧を出す。英数字のすぐ後ろでは、メールアドレスと区別するため間を空ける。 */
export function startFileLink(view: EditorView): void {
  const { from } = view.state.selection.main;
  const isAfterWord = /[\w.]$/u.test(view.state.sliceDoc(Math.max(0, from - 1), from));
  view.dispatch(view.state.replaceSelection(isAfterWord ? " @" : "@"), {
    scrollIntoView: true,
    userEvent: "input",
  });
  startCompletion(view);
}

function toFileOptions(
  { pos, state }: CompletionContext,
  files: readonly LinkedFile[],
): CompletionResult {
  const query = toMentionQuery(state.sliceDoc(state.doc.lineAt(pos).from, pos));
  if (query === undefined || isInCode(state, pos)) return { from: pos, options: [] };
  return {
    filter: false,
    from: pos - query.length - "@".length,
    options: findLinkedFiles(files, query).map((file) => ({
      apply: `${toFileLink(file)} `,
      detail: file.name,
      label: file.title,
    })),
  };
}

/** コードの中の @ は、書いたままにする。 */
function isInCode(state: EditorState, position: number): boolean {
  let node: SyntaxNode | null = syntaxTree(state).resolveInner(position, -1);
  while (node !== null && !/Code/u.test(node.name)) node = node.parent;
  return node !== null;
}
