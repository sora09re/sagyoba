import { afterEach, expect, it } from "vite-plus/test";
import { parseCommentLog } from "#shared/comment-log.ts";
import { CommentLinesSchema } from "#shared/values.ts";
import { findPressedComment, markQuotes, readQuote } from "./quotes";

const surface = document.createElement("div");

afterEach(() => {
  surface.remove();
});

async function openPage(html: string): Promise<Document> {
  surface.innerHTML = '<div class="html-document"><iframe></iframe></div>';
  const frame = surface.querySelector("iframe");
  if (frame === null) throw new Error("枠がありません。");
  const loaded = new Promise((resolve) => {
    frame.addEventListener("load", resolve, { once: true });
  });
  frame.srcdoc = html;
  document.body.append(surface);
  await loaded;
  if (frame.contentDocument === null) throw new Error("ページがありません。");
  return frame.contentDocument;
}

it("marks the selected one of the same words on an HTML page", async () => {
  const page = await openPage(
    "<style>p { margin: 20px }</style><p>朝に <b>確認</b> する</p><p>夜に\n <b>確認</b> して寝る</p>",
  );
  const [first, second] = page.querySelectorAll("b");
  page.getSelection()?.selectAllChildren(second);
  const on = readQuote(surface);
  expect(on).toEqual({ after: " して寝る", before: "朝に 確認 する夜に ", quote: "確認" });

  const line = JSON.stringify({ by: "user", id: "c-1", on, text: "これは？" });
  markQuotes(surface, parseCommentLog(CommentLinesSchema.parse(line)).threads);
  const press = (element: Element) => {
    const { height, width, x, y } = element.getBoundingClientRect();
    return findPressedComment(surface, { x: x + width / 2, y: y + height / 2 });
  };
  expect(press(first)).toBeUndefined();
  expect(press(second)).toBe("c-1");
});

it("waits until the page is loaded before it marks a comment", async () => {
  const page = await openPage("<p>確認</p>");
  const line = JSON.stringify({ by: "user", id: "c-1", on: { quote: "確認" }, text: "これは？" });
  const { threads } = parseCommentLog(CommentLinesSchema.parse(line));
  // 読み込みの途中で、まだ body がない。
  const { body } = page;
  body.remove();
  Object.defineProperty(page, "readyState", { configurable: true, value: "loading" });
  markQuotes(surface, threads);

  page.documentElement.append(body);
  Reflect.deleteProperty(page, "readyState");
  markQuotes(surface, threads);
  const { height, x, y } = page.querySelectorAll("p")[0].getBoundingClientRect();
  expect(findPressedComment(surface, { x: x + 4, y: y + height / 2 })).toBe("c-1");
});
