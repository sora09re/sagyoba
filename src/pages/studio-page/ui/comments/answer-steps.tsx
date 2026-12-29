import { Suspense, use, useState } from "react";
import type { AiSteps } from "#shared/ai-activity.ts";
import type { CommentSteps } from "#shared/comment-log.ts";
import { t } from "../../../../shared/lib/i18n";
import { loadSteps } from "../../model/file-sync/file-sync-transport";
import { toClockLabel } from "../../model/workspace/updated-at-label";
import { toActivityText } from "../../../../shared/ui/controls";

/** AI がその返事までにしたこと。はじめはたたんでおき、開いたときに読む。 */
export function AnswerSteps({ steps: { count, id } }: { readonly steps: CommentSteps }) {
  const [hasOpened, setHasOpened] = useState(false);
  return (
    <details
      className="answer-steps"
      onToggle={() => {
        setHasOpened(true);
      }}
    >
      <summary>{t("対応の工程（{0}件）", count)}</summary>
      {hasOpened && (
        <Suspense fallback={<p>{t("読み込んでいます")}</p>}>
          <StepList loading={loadSteps(id)} />
        </Suspense>
      )}
    </details>
  );
}

function StepList({ loading }: { readonly loading: Promise<AiSteps | undefined> }) {
  const steps = use(loading);
  if (steps === undefined) return <p>{t("工程の記録が見つかりません。")}</p>;
  return (
    // 長いとスクロールするので、キーボードでも動かせるようにする。
    // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex
    <ol aria-label={t("対応の工程")} tabIndex={0}>
      {steps.map(({ activity, at }, index) => (
        // 後から並びが変わらず、同じ時刻に同じことをすることもある。
        // oxlint-disable-next-line react/no-array-index-key
        <li key={index} data-action={activity.action}>
          <time dateTime={at}>{toClockLabel(at)}</time>
          <span>{toActivityText(activity)}</span>
        </li>
      ))}
    </ol>
  );
}
