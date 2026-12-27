import { defaultKeymap, history, historyKeymap } from "@codemirror/commands";
import { drawSelection, EditorView, keymap, lineNumbers } from "@codemirror/view";
import { useEffect, useEffectEvent, useLayoutEffect, useRef } from "react";
import { t } from "../../../../shared/lib/i18n";

type SourceEditorProps = {
  readonly onChange: (text: string) => void;
  readonly onSave: () => void;
  /** 改行は LF にそろえたもの。 */
  readonly text: string;
};

/** ファイルの中身を、書いてあるままに出して直す欄。 */
export function SourceEditor({ onChange, onSave, text }: SourceEditorProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<EditorView>(undefined);
  const change = useEffectEvent(onChange);
  const save = useEffectEvent(onSave);

  useEffect(() => {
    const view = new EditorView({
      extensions: [
        lineNumbers(),
        EditorView.lineWrapping,
        EditorView.contentAttributes.of({ "aria-label": t("元のファイルの中身") }),
        drawSelection(),
        history(),
        keymap.of([
          {
            key: "Mod-s",
            preventDefault: true,
            run: () => {
              save();
              return true;
            },
          },
          ...defaultKeymap,
          ...historyKeymap,
        ]),
        EditorView.updateListener.of((update) => {
          if (update.docChanged) change(update.state.sliceDoc());
        }),
      ],
      parent: hostRef.current ?? undefined,
    });
    viewRef.current = view;
    return () => {
      viewRef.current = undefined;
      view.destroy();
    };
  }, []);

  // ファイルの変更が届いたときや、直しを捨てたときだけ、中身を替える。
  useLayoutEffect(() => {
    showText(viewRef.current, text);
  }, [text]);
  // 欄は useEffect で作るので、作った直後にも入れる。
  useEffect(() => {
    showText(viewRef.current, text);
  }, [text]);

  return <div ref={hostRef} className="source-editor" />;
}

function showText(view: EditorView | undefined, text: string) {
  if (view === undefined || view.state.sliceDoc() === text) return;
  view.dispatch({ changes: { from: 0, insert: text, to: view.state.doc.length } });
}
