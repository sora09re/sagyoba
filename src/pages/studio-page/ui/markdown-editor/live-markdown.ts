import { ensureSyntaxTree, syntaxTree } from "@codemirror/language";
import {
  type EditorState,
  type Range,
  StateEffect,
  StateField,
  type Transaction,
} from "@codemirror/state";
import { Decoration, type DecorationSet, EditorView } from "@codemirror/view";
import { editedCell } from "./edited-cell";
import { paintNode, readFrontmatterEnd } from "./markdown-nodes";
import type { MarkdownPainter } from "./markdown-painter";
import type { RenderedBlocks } from "./rendered-blocks";

type Mode = { readonly isFocused: boolean; readonly isPressing: boolean };

type LiveMarkdown = {
  /** カーソルを中に入れない所。リストの印。 */
  readonly atomic: DecorationSet;
  readonly decorations: DecorationSet;
  readonly mode: Mode;
};

const modeChanged = StateEffect.define<Partial<Mode>>();
const parseMilliseconds = 100;

/** 文はそのまま持ち、読む形に見せる。カーソルのある所だけ、Markdown の記号を出す。 */
export function liveMarkdown(blocks: RenderedBlocks) {
  const field = StateField.define<LiveMarkdown>({
    create: (state) => paint(state, blocks, { isFocused: false, isPressing: false }),
    provide: (self) => [
      EditorView.decorations.from(self, ({ decorations }) => decorations),
      EditorView.atomicRanges.of((view) => view.state.field(self).atomic),
    ],
    update: (value, transaction) => {
      const mode = readMode(value.mode, transaction);
      const { docChanged, selection, startState, state } = transaction;
      // 押しているあいだに記号が出ると、文がずれて、思わぬ所まで選んでしまう。
      if (mode.isPressing && !docChanged) return { ...value, mode };
      const isSame =
        !docChanged &&
        selection === undefined &&
        mode === value.mode &&
        state.field(editedCell) === startState.field(editedCell) &&
        syntaxTree(state) === syntaxTree(startState);
      return isSame ? value : paint(state, blocks, mode);
    },
  });

  return [
    editedCell,
    field,
    EditorView.focusChangeEffect.of((_state, isFocused) => modeChanged.of({ isFocused })),
    EditorView.updateListener.of(({ view }) => {
      const isStale = () => view.state.field(field).mode.isFocused !== view.hasFocus;
      if (!isStale()) return;
      // 更新が続くと、CodeMirror はフォーカスの変化を知らせずに捨てることがある。
      queueMicrotask(() => {
        if (isStale()) view.dispatch({ effects: modeChanged.of({ isFocused: view.hasFocus }) });
      });
    }),
    EditorView.domEventHandlers({ mousedown: holdWhilePressing }),
  ];
}

function holdWhilePressing({ button }: MouseEvent, view: EditorView) {
  if (button !== 0) return;
  view.dispatch({ effects: modeChanged.of({ isPressing: true }) });
  const release = () => {
    window.removeEventListener("mouseup", release);
    window.removeEventListener("dragend", release);
    view.dispatch({ effects: modeChanged.of({ isPressing: false }) });
  };
  window.addEventListener("mouseup", release);
  window.addEventListener("dragend", release);
}

function readMode(mode: Mode, { effects }: Transaction): Mode {
  let { isFocused, isPressing } = mode;
  for (const effect of effects) {
    if (effect.is(modeChanged)) ({ isFocused = isFocused, isPressing = isPressing } = effect.value);
  }
  const isSame = isFocused === mode.isFocused && isPressing === mode.isPressing;
  return isSame ? mode : { isFocused, isPressing };
}

function paint(state: EditorState, blocks: RenderedBlocks, mode: Mode): LiveMarkdown {
  const atomic: Range<Decoration>[] = [];
  const decorations: Range<Decoration>[] = [];
  const painter: MarkdownPainter = {
    add: (decoration, from, to = from) => {
      decorations.push(decoration.range(from, to));
    },
    addAtomic: (decoration, from, to) => {
      decorations.push(decoration.range(from, to));
      atomic.push(decoration.range(from, to));
    },
    blocks,
    isEditing: (from, to) =>
      mode.isFocused &&
      state.selection.ranges.some((range) => range.from <= to && range.to >= from),
    state,
  };
  const start = readFrontmatterEnd(painter);
  const tree = ensureSyntaxTree(state, state.doc.length, parseMilliseconds) ?? syntaxTree(state);
  tree.iterate({
    enter: (node) => node.name === "Document" || (node.from >= start && paintNode(painter, node)),
  });
  return {
    atomic: Decoration.set(atomic, true),
    decorations: Decoration.set(decorations, true),
    mode,
  };
}
