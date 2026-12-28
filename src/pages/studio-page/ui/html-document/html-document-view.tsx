import { t } from "../../../../shared/lib/i18n";
import { use, useState } from "react";
import { Button } from "@mantine/core";
import type { HtmlDocument } from "../../../../entities/flowchart";
import { SendCommentContext } from "../comments/start-comment-context";
import { AnswerDraft } from "./answer-draft";
import { hasControls, toAnswerText } from "./html-answers";
import { HtmlFrame } from "./html-frame";
import { toSafeHtml } from "./safe-html";
import { useHtmlAnswers, type HtmlAnswers } from "./use-html-answers";
import "../comments/comments.css";
import "./html-document.css";

type HtmlDocumentViewProps = {
  readonly answers: HtmlAnswers;
  readonly document: HtmlDocument;
  readonly onOpenFile: (name: string) => boolean;
};

/** AI が作った HTML を出す。JavaScript は動かさず、この画面のほかの所にも触らせない。 */
export function HtmlDocumentView({ answers, document, onOpenFile }: HtmlDocumentViewProps) {
  const sendComment = use(SendCommentContext);
  /** 今の枠の中身。AI が直すと、新しいものに替わる。 */
  const [shownPage, setShownPage] = useState<Document>();
  useHtmlAnswers(shownPage, answers);
  /** 送る前に見せている回答。 */
  const [draft, setDraft] = useState<string>();
  const { hasBlockedParts, html } = toSafeHtml(document.text);

  return (
    <section aria-label={document.title} className="app-panel html-document">
      <div className="html-document-bar">
        {hasBlockedParts && (
          <p>
            {t(
              "JavaScript と、外から読み込む部品は動きません。CSS で書き直すよう AI に伝えてください。",
            )}
          </p>
        )}
        {shownPage !== undefined && hasControls(shownPage) && (
          <Button
            disabled={sendComment === undefined}
            size="compact-sm"
            onClick={() => {
              setDraft(toAnswerText(shownPage));
            }}
          >
            {t("回答を AI に送る")}
          </Button>
        )}
      </div>
      {draft !== undefined && (
        <AnswerDraft
          text={draft}
          onClose={() => {
            setDraft(undefined);
          }}
          onSend={sendComment}
        />
      )}
      <HtmlFrame
        html={html}
        shownPage={shownPage}
        title={document.title}
        onLoad={setShownPage}
        onOpenFile={onOpenFile}
      />
    </section>
  );
}
