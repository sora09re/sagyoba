import { type EditorState, type Extension, StateEffect, StateField } from "@codemirror/state";
import { EditorView } from "@codemirror/view";
import { readListLine } from "./list-line";

/** 画像を保存し、ノートに書く文にする。保存できなければ undefined。 */
export type SaveNoteImages = (files: readonly File[]) => Promise<string | undefined>;

const placeAdded = StateEffect.define<{ readonly id: symbol; readonly position: number }>({
  map: ({ id, position }, changes) => ({ id, position: changes.mapPos(position) }),
});
const placeRemoved = StateEffect.define<symbol>();

/** 保存を待つ画像を入れる場所。待つあいだに文が変わっても、同じ言葉の所に保つ。 */
const waitingPlaces = StateField.define<ReadonlyMap<symbol, number>>({
  create: () => new Map(),
  update: (places, { changes, docChanged, effects }) => {
    if (!docChanged && effects.length === 0) return places;
    const next = new Map([...places].map(([id, position]) => [id, changes.mapPos(position)]));
    for (const effect of effects) {
      if (effect.is(placeAdded)) next.set(effect.value.id, effect.value.position);
      if (effect.is(placeRemoved)) next.delete(effect.value);
    }
    return next;
  },
});

/** 貼り付けた画像と、ドロップした画像を、ノートに入れる。 */
export function pasteImages(onSave: SaveNoteImages): Extension {
  return [
    waitingPlaces,
    EditorView.domEventHandlers({
      dragover: (event) => {
        if (event.dataTransfer?.types.includes("Files") === true) event.preventDefault();
        return false;
      },
      drop: (event, view) => {
        const images = readImages(event.dataTransfer);
        if (images.length === 0) return false;
        event.preventDefault();
        const position = view.posAtCoords({ x: event.clientX, y: event.clientY }, false);
        void insertImages(view, position, images, onSave);
        return true;
      },
      paste: (event, view) => {
        const images = readImages(event.clipboardData);
        // 表計算などからの貼り付けには、文と、その見た目の画像の両方が入っている。文のほうを使う。
        if (images.length === 0 || event.clipboardData?.types.includes("text/plain") === true) {
          return false;
        }
        event.preventDefault();
        const { from, to } = view.state.selection.main;
        if (from !== to) view.dispatch({ changes: { from, to }, userEvent: "delete.selection" });
        void insertImages(view, from, images, onSave);
        return true;
      },
    }),
  ];
}

function readImages(data: DataTransfer | null): readonly File[] {
  return [...(data?.files ?? [])].filter(({ type }) => type.startsWith("image/"));
}

async function insertImages(
  view: EditorView,
  position: number,
  images: readonly File[],
  onSave: SaveNoteImages,
) {
  const id = Symbol("images");
  view.dispatch({ effects: placeAdded.of({ id, position }) });
  const text = await onSave(images);
  const place = view.state.field(waitingPlaces).get(id);
  // 待つあいだに、ノートを閉じることがある。
  if (place === undefined || !view.dom.isConnected) return;
  if (text === undefined) {
    view.dispatch({ effects: placeRemoved.of(id) });
    return;
  }
  const { caret, insert } = toOwnLines(view.state, place, text);
  view.dispatch({
    changes: { from: place, insert },
    effects: placeRemoved.of(id),
    scrollIntoView: true,
    // 画像の次の行に置く。画像にカーソルがあると、画像の代わりに元の文が出る。
    selection: { anchor: place + caret },
    userEvent: "input.paste",
  });
}

/** 画像を、前後の文とは別の行にする。空の項目では、その項目に入れる。caret は、画像の次の行の始まり。 */
function toOwnLines(state: EditorState, position: number, text: string) {
  const line = state.doc.lineAt(position);
  const before = line.text.slice(0, position - line.from);
  const after = line.text.slice(position - line.from);
  const isStart = before.trim() === "" || readListLine(before)?.contentStart === before.length;
  const image = `${isStart ? "" : "\n\n"}${text}`;
  if (after.trim() !== "") return { caret: image.length + 2, insert: `${image}\n\n` };
  // 次が空の行なら、それを使う。
  const hasBlankNext =
    after === "" && line.number < state.doc.lines && state.doc.line(line.number + 1).length === 0;
  return { caret: image.length + 1, insert: hasBlankNext ? image : `${image}\n` };
}
