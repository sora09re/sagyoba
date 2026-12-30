import { MantineProvider } from "@mantine/core";
import { createRoot } from "react-dom/client";
import { parseCommentLog } from "#shared/comment-log.ts";
import { CommentLinesSchema, SyncedFileNameSchema } from "#shared/values.ts";
import type { DiffDocument } from "../../../../entities/flowchart";
import type { Comments } from "../../model/comments/comments";
import { CommentSurfaceHarness } from "../comments/comment-surface-harness";
import { DiffDocumentView } from "./diff-document-view";
import "@mantine/core/styles.css";
import "../studio-page.css";

const big = Array.from({ length: 3000 }, (_, index) => `+line ${index + 1}\n`).join("");
const text = `diff --git a/a.ts b/a.ts
--- a/a.ts
+++ b/a.ts
@@ -1,3 +1,3 @@
 const kept = 1;
-const old = 1;
+const next = 2;
 const last = 3;
diff --git a/big.txt b/big.txt
--- a/big.txt
+++ b/big.txt
@@ -0,0 +1,3000 @@
${big}`;
const diff: DiffDocument = {
  createdAt: "",
  id: "a",
  text,
  title: "差分",
  type: "diff",
  updatedAt: "",
};

const nothing = () => {};

type DiffRenderOptions = Pick<Comments, "review" | "start"> & {
  readonly ais?: Comments["ais"];
  readonly log?: string;
};

/** コメントを付けられる差分を描く。返した関数で片付ける。 */
export function renderDiff({ ais = [], log = "", review, start }: DiffRenderOptions) {
  const container = document.createElement("div");
  container.style.cssText = "display:grid;height:600px;width:900px";
  document.body.append(container);
  const root = createRoot(container);
  root.render(
    <MantineProvider>
      <CommentSurfaceHarness
        comments={{
          ...parseCommentLog(CommentLinesSchema.parse(log)),
          aiNames: [],
          ais,
          interrupted: [],
          resume: () => {},
          canSend: true,
          changeDelayed: nothing,
          confirm: nothing,
          delayed: [],
          fileName: SyncedFileNameSchema.parse("a.diff"),
          findFirstToRead: () => 0,
          knownAiNames: [],
          markSeen: nothing,
          reply: nothing,
          review,
          sendLater: nothing,
          setDeleted: nothing,
          setReaction: nothing,
          setResolved: nothing,
          start,
          unconfirmed: [],
          unreadThreads: [],
        }}
        diagram={diff}
      >
        <DiffDocumentView document={diff} />
      </CommentSurfaceHarness>
    </MantineProvider>,
  );
  return () => {
    root.unmount();
    container.remove();
  };
}
