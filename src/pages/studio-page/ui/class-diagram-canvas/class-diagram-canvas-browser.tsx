import { afterEach, beforeEach, expect, it } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser/context";
import {
  connect,
  dragBy,
  nodeOf,
  positionOf,
  readClassIds,
  readNotes,
  readSaved,
  renderImported,
  setUp,
  tearDown,
} from "./class-diagram-ui-driver";

/** クラス図の主な操作を、ユーザーと同じ操作で確かめる。 */

beforeEach(setUp);
afterEach(tearDown);

it("draws the relations with their markers, labels and cardinalities", async () => {
  const container = await renderImported();
  expect(container.querySelectorAll(".react-flow__edge")).toHaveLength(2);
  await expect.element(page.getByRole("button", { name: "関係 owns" })).toBeInTheDocument();
  const cardinalities = [...container.querySelectorAll(".class-relation-cardinality")].map(
    (element) => element.textContent,
  );
  expect(cardinalities.toSorted()).toEqual(["*", "1"]);
  const markers = [...container.querySelectorAll(".react-flow__edge path[marker-start]")];
  expect(markers.map((path) => path.getAttribute("marker-start"))).toEqual([
    expect.stringContaining("triangle"),
    expect.stringContaining("diamond"),
  ]);
});

it("saves the dragged position and undoes it in one step", async () => {
  const container = await renderImported();
  const before = positionOf(await readSaved(), "Dog");
  await dragBy(container, "Dog", 120, 40);
  await expect.poll(async () => positionOf(await readSaved(), "Dog")).not.toEqual(before);
  await page.getByRole("button", { name: "元に戻す", exact: true }).click();
  await expect.poll(async () => positionOf(await readSaved(), "Dog")).toEqual(before);
});

it("deletes selected classes and their relations with the delete key", async () => {
  const container = await renderImported();
  await userEvent.click(nodeOf(container, "Dog").querySelector(".class-diagram-name")!);
  await userEvent.click(nodeOf(container, "Owner").querySelector(".class-diagram-name")!, {
    modifiers: ["Shift"],
  });
  await userEvent.keyboard("{Delete}");
  await expect.poll(() => readClassIds(container)).toEqual(["Animal"]);
  expect((await readSaved()).classModel?.relations).toHaveLength(0);
  await page.getByRole("button", { name: "元に戻す", exact: true }).click();
  await expect.poll(() => readClassIds(container)).toHaveLength(3);
});

it("connects two classes by dragging from a handle onto the other class", async () => {
  const container = await renderImported();
  await connect(container, "Dog", "Owner");
  await expect
    .poll(async () => (await readSaved()).classModel?.relations.at(-1))
    .toMatchObject({ fromClassId: "Dog", toClassId: "Owner", type: "association" });
});

it("edits the selected class name and members on the canvas", async () => {
  const container = await renderImported();
  await userEvent.click(nodeOf(container, "Dog").querySelector(".class-diagram-name")!);
  const name = page.getByRole("textbox", { name: "クラス名" }).first();
  await name.fill("Puppy");
  await userEvent.keyboard("{Enter}");
  await page.getByRole("button", { name: "属性を追加" }).first().click();
  await expect
    .poll(async () => (await readSaved()).classModel?.classes.find((item) => item.id === "Dog"))
    .toMatchObject({ attributes: [expect.objectContaining({ name: "field1" })], name: "Puppy" });
});

it("adds a note to the selected class, edits its text and undoes it", async () => {
  const container = await renderImported();
  await userEvent.click(nodeOf(container, "Dog").querySelector(".class-diagram-name")!);
  await page.getByRole("button", { name: "付箋を追加", exact: true }).click();
  const input = page.getByRole("textbox", { name: "付箋の文" });
  await expect.element(input).toHaveFocus();
  await userEvent.keyboard("鳴く{Enter}走る{Control>}{Enter}{/Control}");
  await expect.poll(readNotes).toMatchObject([{ classId: "Dog", text: "鳴く\n走る" }]);
  await expect
    .poll(() => container.querySelector('.react-flow__edge[data-id="note_1:line"] path'))
    .not.toBeNull();
  await page.getByRole("button", { name: "元に戻す", exact: true }).click();
  await expect.poll(readNotes).toMatchObject([{ text: "付箋" }]);
  await page.getByRole("button", { name: "元に戻す", exact: true }).click();
  await expect.poll(readNotes).toEqual([]);
});

it("keeps the note when its class is deleted, moves it, and deletes it with the delete key", async () => {
  const container = await renderImported();
  await userEvent.click(nodeOf(container, "Dog").querySelector(".class-diagram-name")!);
  await page.getByRole("button", { name: "付箋を追加", exact: true }).click();
  await expect.element(page.getByRole("textbox", { name: "付箋の文" })).toHaveFocus();
  await userEvent.keyboard("{Escape}");
  await userEvent.click(nodeOf(container, "Dog").querySelector(".class-diagram-name")!);
  await userEvent.keyboard("{Delete}");
  await expect.poll(() => readClassIds(container)).toEqual(["Animal", "Owner"]);
  const [note] = await readNotes();
  expect(note.classId).toBeUndefined();
  await dragBy(container, note.id, 60, 80);
  await expect.poll(async () => (await readNotes())[0].position).not.toEqual(note.position);
  await userEvent.click(nodeOf(container, note.id));
  await userEvent.keyboard("{Delete}");
  await expect.poll(readNotes).toEqual([]);
});

it("attaches a note by choosing the class", async () => {
  const container = await renderImported();
  await page.getByRole("button", { name: "付箋を追加", exact: true }).click();
  await expect.element(page.getByRole("textbox", { name: "付箋の文" })).toHaveFocus();
  await userEvent.keyboard("{Escape}");
  await expect.poll(() => container.querySelector(".class-note-text")?.textContent).toBe("付箋");
  await page.getByRole("button", { name: "選んだものを編集する" }).click();
  await page.getByRole("combobox", { name: "付け先のクラス" }).click();
  await page.getByRole("option", { name: "Owner" }).click();
  await expect.poll(readNotes).toMatchObject([{ classId: "Owner" }]);
});

it("attaches a note by dragging from the note onto a class", async () => {
  const container = await renderImported();
  await userEvent.click(nodeOf(container, "Dog").querySelector(".class-diagram-name")!);
  await page.getByRole("button", { name: "付箋を追加", exact: true }).click();
  await expect.element(page.getByRole("textbox", { name: "付箋の文" })).toHaveFocus();
  await userEvent.keyboard("{Escape}");
  await connect(container, "note_1", "Owner");
  await expect.poll(readNotes).toMatchObject([{ classId: "Owner" }]);
  expect((await readSaved()).classModel?.relations).toHaveLength(2);
});
