import { Annotation, Transaction } from "@codemirror/state";
import { EditorView } from "@codemirror/view";
import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from "react";
import { toTextChanges } from "../../../../entities/flowchart";
import { completeFileLinks } from "./note-file-links";
import type { SaveNoteImages } from "./note-images";
import type { LinkedFile } from "../../model/comments/linked-files";
import { toNoteExtensions } from "./note-extensions";
import { createRenderedBlocks } from "./rendered-blocks";

type NoteViewInput = {
  /** @ で選べるファイル。 */
  readonly files: readonly LinkedFile[];
  readonly onChangeText: (shown: string, next: string) => Promise<void>;
  readonly onOpenLink: (href: string) => void;
  readonly onSaveImages: SaveNoteImages;
  readonly text: string;
};

const fromFile = Annotation.define<boolean>();

/**
 * ノートを書く欄。打った文字は、保存を待たずにすぐ出す。
 * 変換中の文字はまだ保存しない。ファイルの変更が届いたときは、違う所だけを直し、カーソルを同じ言葉の所に保つ。
 */
export function useNoteView(input: NoteViewInput) {
  // エディタは改行を LF にそろえるので、比べる文もそろえる。
  const text = input.text.replaceAll("\r\n", "\n");
  const [blocks] = useState(createRenderedBlocks);
  const [, setSavedCount] = useState(0);
  const [isWriting, setIsWriting] = useState(false);
  const hostRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<EditorView>(undefined);
  /** 保存に渡した、いちばん新しい文。 */
  const sharedRef = useRef(text);
  const savingRef = useRef(0);

  const changeText = useEffectEvent(input.onChangeText);
  const openLink = useEffectEvent(input.onOpenLink);
  const readFiles = useEffectEvent(() => input.files);
  const saveImages = useEffectEvent(input.onSaveImages);

  useEffect(() => {
    const save = (view: EditorView) => {
      const shown = sharedRef.current;
      const next = view.state.sliceDoc();
      if (shown === next) return;
      sharedRef.current = next;
      savingRef.current += 1;
      void changeText(shown, next).finally(() => {
        savingRef.current -= 1;
        setSavedCount((count) => count + 1);
      });
    };
    const view = new EditorView({
      extensions: [
        completeFileLinks(() => readFiles()),
        toNoteExtensions(blocks, {
          onOpenLink: (href) => {
            openLink(href);
          },
          onSaveImages: (files) => saveImages(files),
        }),
        EditorView.updateListener.of((update) => {
          setIsWriting(update.view.hasFocus);
          const isTyped = update.transactions.some(
            (transaction) => transaction.docChanged && transaction.annotation(fromFile) !== true,
          );
          if (isTyped && !update.view.composing) save(update.view);
        }),
        EditorView.domEventHandlers({
          compositionend: (_event, composed) => {
            // 確定した文字がエディタに入ってから保存する。変換中に届いた変更も、このあと重ねる。
            setTimeout(() => {
              if (composed.composing) return;
              save(composed);
              setSavedCount((count) => count + 1);
            });
          },
        }),
      ],
      parent: hostRef.current ?? undefined,
      doc: sharedRef.current,
    });
    sharedRef.current = view.state.sliceDoc();
    viewRef.current = view;
    return () => {
      viewRef.current = undefined;
      view.destroy();
    };
  }, [blocks]);

  // 描いた文が最新のうちに合わせる。useEffect では、動くまでに次の文字の保存が終わり、1つ前の文に戻すことがある。
  useLayoutEffect(() => {
    const view = viewRef.current;
    // 保存を待つ文字や変換中の文字があれば、終わってから合わせる。
    if (view === undefined || savingRef.current > 0 || view.composing) return;
    showSavedText(view, text);
    sharedRef.current = text;
  });

  const readView = () => viewRef.current;

  return { blocks, hostRef, isWriting, readView };
}

function showSavedText(view: EditorView, text: string) {
  const changes = toTextChanges(view.state.sliceDoc(), text);
  if (changes.length === 0) return;
  view.dispatch({
    annotations: [fromFile.of(true), Transaction.addToHistory.of(false)],
    changes: changes.map(({ end, inserted, start }) => ({
      from: start,
      insert: inserted,
      to: end,
    })),
  });
}
