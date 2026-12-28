import { t } from "@/shared/lib/i18n";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { copyText } from "./copy-text";
import type { DraftStorage } from "./draft-storage";

type CopyState =
  | { readonly kind: "idle" }
  | { readonly kind: "copied" }
  | { readonly kind: "manual"; readonly text: string };

const idleCopyState: CopyState = { kind: "idle" };

type AtlasCanvasFrameProps = {
  readonly children: ReactNode;
  /** 図を動かすたびに変わる値。変わったら「コピーしました」の表示を消す。 */
  readonly diagramVersion: string;
  readonly draftStorage: DraftStorage;
  readonly hasDraft: boolean;
  /** 下書きを消したあとに呼ぶ（コピーしたとき、下書きを捨てたとき）。 */
  readonly onDraftCleared: () => void;
  /** 「下書きを捨てる」で、元の位置の図に戻す。 */
  readonly onDiscardDraft: () => void;
  /** コピーするテキスト（元のテキストの位置の行だけを今の位置で書き直したもの）。 */
  readonly toCopyText: () => string;
};

/** 埋め込みの図の枠。上に「Mermaid をコピー」と下書きの案内を出し、その下に図を置く。 */
export function AtlasCanvasFrame({
  children,
  diagramVersion,
  draftStorage,
  hasDraft,
  onDiscardDraft,
  onDraftCleared,
  toCopyText,
}: AtlasCanvasFrameProps) {
  const [copy, setCopy] = useState({ state: idleCopyState, version: diagramVersion });
  const copyState = copy.version === diagramVersion ? copy.state : idleCopyState;
  const setCopyState = (state: CopyState) => {
    setCopy({ state, version: diagramVersion });
  };
  const finishCopy = () => {
    draftStorage.clear();
    onDraftCleared();
    setCopyState({ kind: "copied" });
  };
  const copyDiagram = async () => {
    const text = toCopyText();
    if (await copyText(text)) finishCopy();
    else setCopyState({ kind: "manual", text });
  };

  return (
    <div className="app-shell atlas-canvas-shell">
      <AtlasCanvasBar
        hasCopied={copyState.kind === "copied"}
        hasDraft={hasDraft}
        onCopy={() => void copyDiagram()}
        onDiscardDraft={() => {
          draftStorage.clear();
          onDraftCleared();
          onDiscardDraft();
        }}
      />
      {copyState.kind === "manual" && (
        <ManualCopy
          // 文字が変わったら作り直し、新しい文字を選んだ状態にする。
          key={copyState.text}
          text={copyState.text}
          onClose={() => {
            setCopyState(idleCopyState);
          }}
          onCopy={finishCopy}
        />
      )}
      {children}
    </div>
  );
}

function AtlasCanvasBar({
  hasCopied,
  hasDraft,
  onCopy,
  onDiscardDraft,
}: {
  readonly hasCopied: boolean;
  readonly hasDraft: boolean;
  readonly onCopy: () => void;
  readonly onDiscardDraft: () => void;
}) {
  return (
    <div className="atlas-canvas-bar">
      <button type="button" onClick={onCopy}>
        {t("Mermaid をコピー")}
      </button>
      {hasDraft && (
        <>
          <span className="atlas-canvas-note">{t("動かした位置はまだコピーしていません")}</span>
          <button type="button" onClick={onDiscardDraft}>
            {t("下書きを捨てる")}
          </button>
        </>
      )}
      <output className="atlas-canvas-note" aria-live="polite">
        {hasCopied ? t("位置の行を含めてコピーしました") : ""}
      </output>
    </div>
  );
}

/** クリップボードに書けないとき（file:// など）に出す、選んでコピーするためのテキスト欄。 */
function ManualCopy({
  onClose,
  onCopy,
  text,
}: {
  readonly onClose: () => void;
  readonly onCopy: () => void;
  readonly text: string;
}) {
  const textAreaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    textAreaRef.current?.focus();
    textAreaRef.current?.select();
  }, []);

  return (
    <div className="atlas-canvas-manual-copy">
      <p className="atlas-canvas-note">
        {t(
          "クリップボードに書けませんでした。下のテキストを選んで、⌘C か Ctrl+C でコピーしてください。",
        )}
      </p>
      <textarea
        ref={textAreaRef}
        aria-label={t("位置の行を含んだ Mermaid")}
        readOnly
        rows={8}
        value={text}
        onCopy={onCopy}
      />
      <button type="button" onClick={onClose}>
        {t("閉じる")}
      </button>
    </div>
  );
}
