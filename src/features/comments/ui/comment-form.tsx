import { t } from "@/shared/lib/i18n";
import { CloseButton } from "@mantine/core";
import { useState } from "react";
import { AttachImagesButton, ImageDropTarget } from "./attach-images";
import { ConnectAiNote } from "./connect-ai-note";
import { DraftImages } from "./draft-images";
import { MentionInput } from "./mention-input";
import { SendButtons } from "./send-buttons";
import { SendLaterButton } from "./send-later-button";
import { useImageDraft } from "./use-image-draft";
import { useSuggestion, type SuggestedMessage } from "./use-suggestion";

type CommentFormProps = {
  readonly aiNames: readonly string[];
  readonly canSend: boolean;
  /** 出したときに、入力欄へフォーカスを移すか。 */
  readonly isFocusedWhenShown: boolean;
  readonly label: string;
  /** レビューの下書きに足す。ためられない所では undefined。 */
  readonly onAddToReview?: ((text: string) => void) | undefined;
  readonly onSend: (text: string) => void;
  readonly onSendLater: (text: string, sendAt: Date) => void;
  /** 空の入力欄に薄く出し、Tab で入れられる、次の一言の候補。 */
  readonly suggestion: SuggestedMessage | undefined;
};

/** コメントの入力欄。Enter で送り、Shift+Enter で改行する。画像やファイルは、ボタンで選ぶほか、貼り付けやドロップでも添えられる。 */
export function CommentForm({
  aiNames,
  canSend,
  isFocusedWhenShown,
  label,
  onAddToReview,
  onSend,
  onSendLater,
  suggestion,
}: CommentFormProps) {
  const [text, setText] = useState("");
  const draft = useImageDraft();
  const change = (written: string) => {
    setText(written);
    draft.clearProblem();
  };
  const suggested = useSuggestion({ onTake: change, suggestion, value: text });
  const hasContent = text.trim() !== "" || draft.images.length > 0;
  const isSendable = canSend && hasContent && !draft.isSaving;
  const sendWith = async (deliver: (text: string) => void) => {
    if (!isSendable) return;
    const written = await draft.saveWith(text.trim());
    if (written === undefined) return;
    deliver(written);
    suggested.dismiss();
    // 画像を保存しているあいだに書き足した文は、消さない。
    setText((current) => (current === text ? "" : current));
  };
  const send = () => {
    void sendWith(onSend);
  };
  const addImages = (files: readonly File[]) => {
    void draft.add(files);
  };

  return (
    <>
      <ConnectAiNote />
      <ImageDropTarget onAdd={addImages}>
        <DraftImages disabled={draft.isSaving} images={draft.images} onRemove={draft.remove} />
        {draft.problem !== undefined && (
          <div className="comment-form-problem">
            <p role="alert">{draft.problem}</p>
            <CloseButton aria-label={t("閉じる")} size="xs" onClick={draft.clearProblem} />
          </div>
        )}
        <MentionInput
          aiNames={aiNames}
          description={canSend ? undefined : t("同期が切れています。再接続すると送信できます。")}
          isFocusedWhenShown={isFocusedWhenShown}
          label={label}
          suggested={suggested}
          value={text}
          onChange={change}
          onSend={send}
        />
        <AttachImagesButton disabled={!canSend || draft.isSaving} onAdd={addImages} />
        <SendLaterButton
          disabled={!isSendable}
          onChoose={(sendAt) => {
            void sendWith((written) => {
              onSendLater(written, sendAt);
            });
          }}
        />
        <SendButtons
          disabled={!isSendable}
          onAddToReview={
            onAddToReview &&
            (() => {
              void sendWith(onAddToReview);
            })
          }
          onSend={send}
        />
      </ImageDropTarget>
    </>
  );
}
