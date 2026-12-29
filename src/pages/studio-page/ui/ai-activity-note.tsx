import type { AiActivity } from "#shared/ai-activity.ts";
import { toActivityText } from "../model/activity-text";

/** 対応している AI が今していること。1行に収め、入りきらない分は title で見せる。 */
export function AiActivityNote({ activity }: { readonly activity: AiActivity }) {
  const text = toActivityText(activity);
  return (
    <span className="ai-activity" title={text}>
      {text}
    </span>
  );
}
