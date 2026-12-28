import { afterEach, beforeEach, expect, it, vi } from "vite-plus/test";
import { page, userEvent, type Locator } from "vite-plus/test/browser/context";
import { DiffLinesTargetSchema } from "#shared/comment-line-schemas.ts";
import type { CommentTarget } from "#shared/comment-log.ts";
import { ReviewDraftSchema } from "#shared/review-drafts.ts";
import { AiNameSchema, CommentIdSchema, type CommentId } from "#shared/values.ts";
import type { Comments, Review } from "@/features/comments";
import { renderDiff } from "./diff-comments-test-render";

const start = vi.fn<(on: CommentTarget, text: string) => CommentId>(() =>
  CommentIdSchema.parse("new"),
);
let cleanup = () => {};

beforeEach(async () => {
  await page.viewport(1200, 800);
  start.mockClear();
});
afterEach(() => {
  cleanup();
});

function render(log: string, review: Review, ais: Comments["ais"] = []) {
  cleanup = renderDiff({ ais, log, review, start });
}

const last = page.getByRole("button", { exact: true, name: "a.ts の3行目にコメントする" });
const input = page.getByRole("textbox", { name: "コメントを書く" });

const createReview = (texts: readonly string[] = []) => ({
  add: vi.fn<Review["add"]>(),
  drafts: texts.map((written, index) =>
    ReviewDraftSchema.parse({
      id: `d-${index}`,
      name: "a.diff",
      on: { line: index + 1, path: "a.ts", side: "after" },
      text: written,
    }),
  ),
  edit: vi.fn<Review["edit"]>(),
  remove: vi.fn<Review["remove"]>(),
  send: vi.fn<Review["send"]>(() => CommentIdSchema.parse("all")),
});

it("collects a comment instead of sending it, and closes to read on", async () => {
  const review = createReview();
  render("", review);
  await last.click();
  await input.fill("名前を変えて");
  await page.getByRole("button", { name: "レビューに追加" }).click();
  expect(review.add).toHaveBeenCalledWith(
    DiffLinesTargetSchema.parse({ line: 3, path: "a.ts", side: "after" }),
    "名前を変えて",
  );
  await expect.element(input).not.toBeInTheDocument();
  await last.click();
  await input.fill("これは？");
  await page.getByRole("button", { name: "すぐ聞く" }).click();
  expect(start).toHaveBeenCalledOnce();
  expect(review.add).toHaveBeenCalledOnce();
});

it("changes a draft from its mark on the line", async () => {
  const review = createReview(["はじめ"]);
  render("", review);
  await page.getByRole("button", { name: "a.ts の1行目の下書き" }).click();
  await page.getByRole("button", { name: "直す" }).click();
  await page.getByRole("textbox", { name: "下書きを直す" }).fill("直した");
  await page.getByRole("button", { name: "保存" }).click();
  expect(review.edit).toHaveBeenCalledWith(review.drafts[0], "直した");
  await page.getByRole("button", { name: "下書きを消す" }).click();
  await page.getByRole("button", { name: "下書きを消す" }).click();
  expect(review.remove).toHaveBeenCalledWith("d-0");
});

it("sends all the drafts to the AI that waits", async () => {
  const review = createReview(["1つ目", "2つ目"]);
  render("", review, [
    { name: AiNameSchema.parse("Haru"), state: "working" },
    { name: AiNameSchema.parse("Sora"), state: "waiting" },
  ]);
  await page.getByRole("button", { name: "レビュー中 2件" }).click();
  await expect.element(page.getByText("2つ目")).toBeVisible();
  await expect.element(page.getByRole("combobox", { name: "任せる AI" })).toHaveValue("Sora");
  await page.getByRole("textbox", { name: "全体への一言（任意）" }).fill("テストも足して");
  await page.getByRole("button", { name: "2件をまとめて頼む" }).click();
  expect(review.send).toHaveBeenCalledWith("テストも足して", "Sora");
});

it("shows how many of the collected comments AI answered, and opens them", async () => {
  const lines = [
    '{"by":"user","id":"all","review":["one","two"],"text":"まとめて"}',
    '{"by":"user","id":"one","on":{"path":"a.ts","side":"after","line":1},"text":"1つ目"}',
    '{"by":"user","id":"two","on":{"path":"a.ts","side":"after","line":3},"text":"2つ目"}',
    '{"by":"ai","reply":"one","text":"直しました"}',
  ];
  render(lines.join("\n"), createReview());
  await page.getByRole("button", { name: /^コメントの一覧/u }).click();
  await page.getByText("まとめて", { exact: true }).click();
  await page.getByText("2件中 1件に AI が返信").click();
  await page.getByRole("button", { name: /1つ目/u }).click();
  await expect.element(page.getByText("直しました")).toBeVisible();
});

const sentLog = [
  '{"by":"user","id":"all","text":"まとめて"}',
  '{"by":"user","id":"one","on":{"path":"a.ts","side":"after","line":1},"text":"1つ目"}',
].join("\n");
const reviewCard = page.getByRole("region", { name: "コメント: まとめて頼む" });
const sentCard = page.getByRole("region", { name: "コメント: 全体" });
const lineCard = page.getByRole("region", { name: /^コメント: a\.ts/u });
const openReview = () => page.getByRole("button", { name: "レビュー中 1件" }).click();
const sendReview = () => page.getByRole("button", { name: "1件をまとめて頼む" }).click();

function readPlace(card: Locator) {
  const { x, y } = card.element().getBoundingClientRect();
  return { x: Math.round(x), y: Math.round(y) };
}

async function moveCard(card: Locator, x: number, y: number) {
  const before = readPlace(card);
  const title = card.getByRole("heading").first();
  await userEvent.dragAndDrop(title, title, {
    force: true,
    sourcePosition: { x: 5, y: 5 },
    targetPosition: { x: 5 + x, y: 5 + y },
  });
  const moved = { x: before.x + x, y: before.y + y };
  await expect.poll(() => readPlace(card)).toEqual(moved);
  return moved;
}

it("shows the sent thread where the review was moved to", async () => {
  render(sentLog, createReview(["下書き"]));
  await openReview();
  const moved = await moveCard(reviewCard, -200, 60);
  await sendReview();
  await expect.element(sentCard).toBeVisible();
  await expect.poll(() => readPlace(sentCard)).toEqual(moved);
});

it("does not take the place of a moved thread over to the review or its sent thread", async () => {
  render(sentLog, createReview(["下書き"]));
  await openReview();
  const automatic = readPlace(reviewCard);
  await page.getByRole("button", { name: "コメントを閉じる" }).click();
  await page.getByRole("button", { name: /^コメントの一覧/u }).click();
  await page.getByRole("button", { name: /1つ目/u }).click();
  await expect.element(lineCard).toBeVisible();
  await moveCard(lineCard, -40, 90);
  await openReview();
  await expect.poll(() => readPlace(reviewCard)).toEqual(automatic);
  await sendReview();
  await expect.element(sentCard).toBeVisible();
  await expect.poll(() => readPlace(sentCard)).toEqual(automatic);
});

it("does not take the place of the sent thread over to the next review", async () => {
  render(sentLog, createReview(["下書き"]));
  await openReview();
  const automatic = readPlace(reviewCard);
  await sendReview();
  await expect.element(sentCard).toBeVisible();
  await moveCard(sentCard, -200, 60);
  await openReview();
  await expect.poll(() => readPlace(reviewCard)).toEqual(automatic);
});

it("keeps the reply being written when the sent thread is opened again", async () => {
  const review = createReview(["下書き"]);
  review.send.mockReturnValue(CommentIdSchema.parse("one"));
  render(sentLog, review);
  await openReview();
  await sendReview();
  await expect.element(lineCard).toBeVisible();
  const reply = page.getByRole("textbox", { name: "返信する" });
  await reply.fill("書きかけ");
  await page.getByRole("button", { name: /^a\.ts.*のコメント/u }).click();
  await expect.element(reply).toHaveFocus();
  await expect.element(reply).toHaveValue("書きかけ");
});

const corner = page.getByRole("button", { name: "コメントの大きさを変える" });

function readHeight(card: Locator) {
  return Math.round(card.element().getBoundingClientRect().height);
}

async function makeTaller(card: Locator) {
  const height = readHeight(card) + 60;
  await userEvent.dragAndDrop(corner, corner, {
    force: true,
    sourcePosition: { x: 9, y: 9 },
    targetPosition: { x: 9, y: 69 },
  });
  await expect.poll(() => readHeight(card)).toBe(height);
  return height;
}

it("keeps the height of the review in its sent thread, but not that of another thread", async () => {
  render(sentLog, createReview(["下書き"]));
  await openReview();
  const automatic = readHeight(reviewCard);
  await page.getByRole("button", { name: /^コメントの一覧/u }).click();
  await page.getByRole("button", { name: /1つ目/u }).click();
  await makeTaller(lineCard);
  await openReview();
  await expect.poll(() => readHeight(reviewCard)).toBe(automatic);

  const taller = await makeTaller(reviewCard);
  await sendReview();
  await expect.element(sentCard).toBeVisible();
  await expect.poll(() => readHeight(sentCard)).toBe(taller);
});
