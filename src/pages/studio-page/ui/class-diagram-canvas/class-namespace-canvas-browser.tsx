import { afterEach, beforeEach, expect, it } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser/context";
import {
  dragBy,
  nodeOf,
  positionOf,
  readNotes,
  readSaved,
  renderImported,
  setUp,
  tearDown,
} from "./class-diagram-ui-driver";

/** クラス図の枠を、ユーザーと同じ操作で確かめる。 */

const framedSource = `classDiagram
  namespace Order {
    class Paid
    class Item
  }
  class Product
  Paid --> Item
  Item --> Product
  note for Paid "ルール"
  %% layout Paid 0 0
  %% layout Item 0 260
  %% layout Product 500 0
  %% layout note:Paid 260 0`;

beforeEach(setUp);
afterEach(tearDown);

async function readNamespaceOf(classId: string) {
  const { classModel } = await readSaved();
  const id = classModel?.classes.find((item) => item.id === classId)?.namespaceId;
  return classModel?.namespaces?.find((item) => item.id === id)?.name;
}

const frameId = "namespace:Order";

it("wraps the selected classes, names the frame and undoes it", async () => {
  const container = await renderImported();
  const wrap = page.getByRole("button", { name: "枠で囲む", exact: true });
  await userEvent.click(nodeOf(container, "Dog").querySelector(".class-diagram-name")!);
  await userEvent.click(nodeOf(container, "Animal").querySelector(".class-diagram-name")!, {
    modifiers: ["Shift"],
  });
  await wrap.click();
  await expect.element(page.getByRole("textbox", { name: "枠の名前" }).first()).toHaveFocus();
  await userEvent.keyboard("動物{Enter}");
  await expect.poll(() => readNamespaceOf("Dog")).toBe("動物");
  expect(await readNamespaceOf("Animal")).toBe("動物");
  expect(await readNamespaceOf("Owner")).toBeUndefined();
  await page.getByRole("button", { name: "元に戻す", exact: true }).click();
  await expect.poll(() => readNamespaceOf("Dog")).toBe("集約");
  await page.getByRole("button", { name: "元に戻す", exact: true }).click();
  await expect.poll(() => readNamespaceOf("Dog")).toBeUndefined();
});

it("moves the classes and their notes with the frame", async () => {
  const container = await renderImported(framedSource);
  const topOf = (id: string) => nodeOf(container, id).getBoundingClientRect().top;
  const before = { frame: topOf(frameId), paid: topOf("Paid") };
  await dragBy(container, frameId, 0, 90);
  await expect.poll(async () => positionOf(await readSaved(), "Paid")?.y).toBeGreaterThan(50);
  const saved = await readSaved();
  const dy = positionOf(saved, "Paid")!.y;
  expect(positionOf(saved, "Item")).toEqual({ x: 0, y: 260 + dy });
  expect(positionOf(saved, "Product")).toEqual({ x: 500, y: 0 });
  expect((await readNotes())[0].position).toEqual({ x: 260, y: dy });
  // 枠は、中のクラスと画面の上でも同じだけ動く。
  expect(topOf("Paid") - before.paid).toBeGreaterThan(50);
  expect(topOf(frameId) - before.frame).toBeCloseTo(topOf("Paid") - before.paid, 0);
  await page.getByRole("button", { name: "元に戻す", exact: true }).click();
  await expect.poll(async () => positionOf(await readSaved(), "Paid")).toEqual({ x: 0, y: 0 });
  expect(positionOf(await readSaved(), "Item")).toEqual({ x: 0, y: 260 });
  expect((await readNotes())[0].position).toEqual({ x: 260, y: 0 });
});

it("puts a class into the frame it is dropped on, and takes it out in the editor", async () => {
  const container = await renderImported(framedSource);
  const frame = nodeOf(container, frameId).getBoundingClientRect();
  const product = nodeOf(container, "Product").getBoundingClientRect();
  await dragBy(
    container,
    "Product",
    frame.left + frame.width / 2 - (product.left + product.width / 2),
    frame.top + frame.height / 2 - (product.top + product.height / 2),
  );
  await expect.poll(() => readNamespaceOf("Product")).toBe("Order");
  await userEvent.click(nodeOf(container, "Product").querySelector(".class-diagram-card-header")!);
  await page.getByRole("button", { name: "選んだものを編集する" }).click();
  await page.getByRole("combobox", { name: "入っている枠" }).click();
  await page.getByRole("option", { name: "枠に入れない" }).click();
  await expect.poll(() => readNamespaceOf("Product")).toBeUndefined();
});

it("keeps a class in its frame when it is dragged far away", async () => {
  const container = await renderImported(framedSource);
  const before = nodeOf(container, frameId).getBoundingClientRect().height;
  await dragBy(container, "Item", 0, 120);
  await expect.poll(async () => positionOf(await readSaved(), "Item")?.y).toBeGreaterThan(300);
  expect(await readNamespaceOf("Item")).toBe("Order");
  expect(nodeOf(container, frameId).getBoundingClientRect().height).toBeGreaterThan(before + 60);
});

it("removes only the frame with the delete key", async () => {
  const container = await renderImported(framedSource);
  await page.getByRole("button", { name: "枠「Order」" }).click();
  await expect
    .poll(() => container.querySelector(".class-namespace")?.classList.contains("is-selected"))
    .toBe(true);
  await userEvent.keyboard("{Delete}");
  await expect.poll(async () => (await readSaved()).classModel?.namespaces).toEqual([]);
  expect((await readSaved()).classModel?.classes).toHaveLength(3);
});

it("removes the frame with its last class", async () => {
  const container = await renderImported(framedSource);
  await userEvent.click(nodeOf(container, "Paid").querySelector(".class-diagram-card-header")!);
  await userEvent.click(nodeOf(container, "Item").querySelector(".class-diagram-card-header")!, {
    modifiers: ["Shift"],
  });
  await userEvent.keyboard("{Delete}");
  await expect.poll(async () => (await readSaved()).classModel?.classes).toHaveLength(1);
  expect((await readSaved()).classModel?.namespaces).toEqual([]);
  await expect.poll(() => container.querySelector(".class-namespace")).toBeNull();
});
