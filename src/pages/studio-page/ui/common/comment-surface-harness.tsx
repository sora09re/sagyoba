import { useState, type ComponentProps } from "react";
import { closedCommentView, CommentSurface } from "@/features/comments";

/** ブラウザテスト向けに、開いているコメントを自分で持つ CommentSurface。 */
export function CommentSurfaceHarness(
  props: Omit<ComponentProps<typeof CommentSurface>, "onChangeView" | "view">,
) {
  const [view, setView] = useState(closedCommentView);
  return <CommentSurface {...props} view={view} onChangeView={setView} />;
}
