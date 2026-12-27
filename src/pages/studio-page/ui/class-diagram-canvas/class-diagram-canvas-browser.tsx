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

const readLabel = async () => (await readSaved()).classModel?.relations[0]?.label;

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

it("names a relation on the line, undoes it, and deletes it with the button on the line", async () => {
  const container = await renderImported();
  const pressLine = () => {
    container
      .querySelector(".react-flow__edge .react-flow__edge-interaction")!
      .dispatchEvent(new MouseEvent("click", { bubbles: true }));
  };
  const input = page.getByRole("textbox", { name: "接続ラベル" });
  pressLine();
  await expect.element(input).toBeVisible();
  await input.fill("is a");
  await userEvent.keyboard("{Enter}");
  await expect.poll(readLabel).toBe("is a");
  await page.getByRole("button", { name: "元に戻す", exact: true }).click();
  await expect.poll(readLabel).toBeUndefined();
  pressLine();
  await expect.element(input).toHaveValue("");
  await input.fill("kind of");
  await userEvent.click(container.querySelector(".react-flow__pane")!, {
    position: { x: 20, y: 300 },
  });
  await expect.poll(readLabel).toBe("kind of");
  await page.getByRole("button", { name: "関係 kind of" }).click();
  await page.getByRole("button", { name: "接続を削除" }).click();
  await expect.poll(async () => (await readSaved()).classModel?.relations).toHaveLength(1);
  await expect.element(input).not.toBeInTheDocument();
  await page.getByRole("button", { name: "元に戻す", exact: true }).click();
  await expect.poll(readLabel).toBe("kind of");
});

it("keeps a relation name on one line when Shift+Enter is pressed", async () => {
  const container = await renderImported();
  container
    .querySelector(".react-flow__edge .react-flow__edge-interaction")!
    .dispatchEvent(new MouseEvent("click", { bubbles: true }));
  await page.getByRole("textbox", { name: "接続ラベル" }).fill("is a");
  await userEvent.keyboard("{Shift>}{Enter}{/Shift}");
  await expect.poll(readLabel).toBe("is a");
});

it("deletes the selected class or relation with the toolbar button", async () => {
  const container = await renderImported();
  const deleteButton = page.getByRole("button", { name: "選んだものを削除", exact: true });
  await expect.element(deleteButton).toBeDisabled();
  await page.getByRole("button", { name: "関係 owns" }).click();
  await deleteButton.click();
  await expect.poll(async () => (await readSaved()).classModel?.relations).toHaveLength(1);
  await expect.element(deleteButton).toBeDisabled();
  await userEvent.click(nodeOf(container, "Owner").querySelector(".class-diagram-name")!);
  await deleteButton.click();
  await expect.poll(() => readClassIds(container)).toEqual(["Animal", "Dog"]);
});

it("deletes a note with the button on its corner, also while writing its text", async () => {
  const container = await renderImported();
  const undo = page.getByRole("button", { name: "元に戻す", exact: true });
  await page.getByRole("button", { name: "付箋を追加", exact: true }).click();
  await expect.element(page.getByRole("textbox", { name: "付箋の文" })).toHaveFocus();
  await userEvent.keyboard("書きかけ");
  await page.getByRole("button", { name: "付箋を削除" }).click();
  await expect.poll(readNotes).toEqual([]);
  await undo.click();
  await expect.poll(readNotes).toMatchObject([{ text: "付箋" }]);
  await expect.poll(() => container.querySelector(".class-note")).not.toBeNull();
  await userEvent.click(nodeOf(container, "note_1"));
  await page.getByRole("button", { name: "付箋を削除" }).click();
  await expect.poll(readNotes).toEqual([]);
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
