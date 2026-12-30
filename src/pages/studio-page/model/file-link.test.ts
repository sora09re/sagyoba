import { expect, it } from "vite-plus/test";
import { toLinkedFileName } from "./file-link";

it.each([
  ["order.mmd", "order.mmd"],
  ["./order.mmd#a", "order.mmd"],
  // 移動する前の場所で書いたリンクも、名前で見つかる。
  ["前の場所/order.mmd", "order.mmd"],
  ["../%E4%BB%95%E4%BA%8B/my%20note.md", "my note.md"],
])("reads the file name of the link %s", (href, name) => {
  expect(toLinkedFileName(href)).toBe(name);
});
