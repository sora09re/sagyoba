import { MantineProvider } from "@mantine/core";
import { createRoot } from "react-dom/client";
import { expect } from "vite-plus/test";
import { page } from "vite-plus/test/browser/context";
import { blankFlowchartTemplate, type FlowchartDiagram } from "../../../../entities/flowchart";
import { parseCommentLog } from "#shared/comment-log.ts";
import { AiActivitySchema } from "#shared/ai-activity.ts";
import {
  AiNameSchema,
  CommentIdSchema,
  CommentLinesSchema,
  SyncedFileNameSchema,
} from "#shared/values.ts";
import type { Comments } from "../../model/comments/comments";
import { findFirstToRead } from "../../model/comments/seen-messages";
import { CommentSurfaceHarness } from "./comment-surface-harness";
import "@mantine/core/styles.css";
import "../studio-page.css";

type SurfaceHandlers = Partial<
  Pick<
    Comments,
    "confirm" | "interrupted" | "resume" | "setReaction" | "setResolved" | "start" | "unconfirmed"
  >
> & {
  readonly onClickDiagram?: () => void;
};
type SurfaceOptions = SurfaceHandlers & { readonly seenMessages?: ReadonlySet<string> };

const diagram: FlowchartDiagram = {
  ...blankFlowchartTemplate,
  edges: [
    {
      from: { id: "api", type: "node" },
      id: "line",
      label: "保存",
      order: 0,
      to: { id: "api", type: "node" },
      type: "normal-arrow",
    },
  ],
  nodes: [{ id: "api", label: "注文API", order: 0, position: { x: 0, y: 0 }, shape: "process" }],
};

export async function renderSurface(
  log: string,
  { seenMessages = new Set(), ...handlers }: SurfaceOptions = {},
) {
  const container = document.createElement("div");
  container.style.cssText = "display:grid;height:600px;width:900px";
  document.body.append(container);
  const root = createRoot(container);
  /** 開いたまま、ファイルに行が足されたときの画面にする。 */
  const update = (nextLog: string) => {
    root.render(toSurface(nextLog, seenMessages, handlers));
  };
  update(log);
  const cleanup = () => {
    root.unmount();
    container.remove();
  };
  const node = page.getByRole("button", { name: "注文API", exact: true });
  await expect.element(node).toBeVisible();
  return { cleanup, node, update };
}

function toSurface(
  log: string,
  seenMessages: ReadonlySet<string>,
  {
    confirm = () => {},
    interrupted = [],
    onClickDiagram,
    resume = () => {},
    setReaction = () => {},
    setResolved = () => {},
    start = () => CommentIdSchema.parse("new"),
    unconfirmed = [],
  }: SurfaceHandlers,
) {
  return (
    <MantineProvider>
      <CommentSurfaceHarness
        comments={{
          ...parseCommentLog(CommentLinesSchema.parse(log)),
          ais: [
            {
              activity: AiActivitySchema.parse({ action: "read", detail: "設計".repeat(90) }),
              name: AiNameSchema.parse("Ren"),
              state: "working",
            },
          ],
          aiNames: ["Haru", "Sora"].map((name) => AiNameSchema.parse(name)),
          knownAiNames: [],
          canSend: true,
          changeDelayed: () => {},
          delayed: [],
          confirm,
          fileName: SyncedFileNameSchema.parse("a.mmd"),
          findFirstToRead: (thread) => findFirstToRead(seenMessages, "a.mmd", thread),
          markSeen: () => {},
          interrupted,
          resume,
          reply: () => {},
          sendLater: () => {},
          setDeleted: () => {},
          setReaction,
          setResolved,
          start,
          unconfirmed,
          unreadThreads: [],
        }}
        diagram={diagram}
      >
        <div style={{ height: 600, position: "relative" }}>
          <button
            className="react-flow__node"
            data-id="api"
            style={{ height: 60, left: 300, position: "absolute", top: 200, width: 120 }}
            type="button"
            onClick={onClickDiagram}
          >
            注文API
          </button>
          <svg height={100} style={{ left: 0, position: "absolute", top: 400 }} width={600}>
            <g className="react-flow__edge" data-id="line">
              <path className="react-flow__edge-path" d="M100,50 L500,50" />
            </g>
          </svg>
          <button
            data-edge-label="line"
            style={{ left: 270, position: "absolute", top: 440 }}
            type="button"
            onClick={(event) => {
              event.stopPropagation();
            }}
          >
            線の名前
          </button>
        </div>
      </CommentSurfaceHarness>
    </MantineProvider>
  );
}
