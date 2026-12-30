import { MantineProvider } from "@mantine/core";
import { createRoot } from "react-dom/client";
import { afterEach, expect, vi } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser/context";
import {
  editTableDocument,
  tableTemplate,
  type TableDocument,
} from "../../../../entities/flowchart";
import { parseCommentLog } from "#shared/comment-log.ts";
import { CommentIdSchema, CommentLinesSchema, SyncedFileNameSchema } from "#shared/values.ts";
import type { Comments } from "../../model/comments/comments";
import { createAnswerStore } from "../../model/file-sync/answer-store";
import { CommentSurfaceHarness } from "../comments/comment-surface-harness";
import { TableView } from "./table-view";
import "@mantine/core/styles.css";
import "../studio-page.css";

export const fileName = SyncedFileNameSchema.parse("a.tsv");

let cleanup = () => {};
afterEach(() => {
  cleanup();
});

export async function renderTable(text: string, log = "") {
  await page.viewport(1200, 800);
  const container = document.createElement("div");
  container.style.cssText = "display:grid;height:700px;width:1100px";
  document.body.append(container);
  const root = createRoot(container);
  const start = vi.fn<Comments["start"]>(() => CommentIdSchema.parse("new"));
  const send = vi.fn<Parameters<typeof createAnswerStore>[0]>(() => true);
  const store = createAnswerStore(send);
  let current: TableDocument = { ...tableTemplate, text, title: "一覧" };
  const draw = (next: TableDocument) => {
    current = next;
    root.render(
      <MantineProvider>
        <div className="app-shell" style={{ display: "grid", height: 700 }}>
          <CommentSurfaceHarness
            comments={{
              ...parseCommentLog(CommentLinesSchema.parse(log)),
              ais: [],
              interrupted: [],
              resume: () => {},
              aiNames: [],
              knownAiNames: [],
              canSend: true,
              confirm: () => {},
              fileName,
              findFirstToRead: () => 0,
              markSeen: () => {},
              reply: () => {},
              setDeleted: () => {},
              setReaction: () => {},
              setResolved: () => {},
              start,
              unconfirmed: [],
              changeDelayed: () => {},
              delayed: [],
              sendLater: () => {},
              unreadThreads: [],
            }}
            diagram={current}
          >
            <TableView
              answers={{ fileName, store }}
              document={current}
              onEdit={async (edit) => {
                await Promise.resolve();
                draw(editTableDocument(current, edit));
              }}
            />
          </CommentSurfaceHarness>
        </div>
      </MantineProvider>,
    );
  };
  draw(current);
  cleanup = () => {
    root.unmount();
    container.remove();
  };
  await expect.poll(() => document.querySelector(".table-document")).not.toBeNull();
  return {
    readSaved: () => current.text,
    receive: (next: string) => {
      draw({ ...current, text: next });
    },
    send,
    start,
  };
}

export const findCell = (row: number, column: number) => {
  const cell = document.querySelector<HTMLElement>(
    `[data-cell-row="${row}"][data-cell-column="${column}"]`,
  );
  if (cell === null) throw new Error(`セル ${row}, ${column} がない`);
  return cell;
};
export const readNames = () =>
  [...document.querySelectorAll('[data-cell-column="0"]')].map(({ textContent }) => textContent);
export const openColumn = async (name: string) => {
  await userEvent.click(page.getByRole("button", { name: `列「${name}」の操作` }));
};
