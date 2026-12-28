import { MantineProvider } from "@mantine/core";
import { createRoot } from "react-dom/client";
import { expect } from "vite-plus/test";
import { page } from "vite-plus/test/browser/context";
import { createIndexedDbFileRepository } from "../../../../entities/studio-file";
import type { ClassDiagram, ClassDiagramNote } from "../../../../entities/class-diagram";
import { StudioPage } from "../studio-page";
import "@mantine/core/styles.css";
import "../studio-page.css";

/** クラス図の画面のテストで使う、図の読み込みと、ユーザーと同じ操作。 */

const repository = createIndexedDbFileRepository();

const defaultSource = `classDiagram
  class Animal {
    +String name
    +makeSound() void
  }
  class Dog
  class Owner
  Animal <|-- Dog
  Owner "1" o-- "*" Animal : owns`;

let cleanup = () => {};

export async function setUp() {
  await page.viewport(1400, 900);
  const summaries = await repository.list();
  await Promise.all(summaries.map((summary) => repository.delete(summary.id)));
}

export function tearDown() {
  cleanup();
}

export async function renderImported(source = defaultSource): Promise<HTMLElement> {
  const container = document.createElement("div");
  container.style.cssText = "height:880px;width:1380px;display:grid";
  document.body.append(container);
  const root = createRoot(container);
  root.render(
    <MantineProvider>
      <StudioPage />
    </MantineProvider>,
  );
  cleanup = () => {
    root.unmount();
    container.remove();
  };
  await page.getByRole("button", { name: "Mermaid からインポート", exact: true }).click();
  await page.getByRole("textbox", { name: "Mermaid コード", exact: true }).fill(source);
  await page.getByRole("button", { name: "インポート", exact: true }).click();
  await expect.poll(() => readClassIds(container)).not.toHaveLength(0);
  await expect
    .poll(() => container.querySelectorAll(".react-flow__edge path").length)
    .toBeGreaterThan(0);
  return container;
}

export function readClassIds(container: HTMLElement): string[] {
  return [...container.querySelectorAll<HTMLElement>(".react-flow__node-class-node")]
    .map((node) => node.dataset.id ?? "")
    .toSorted();
}

export function nodeOf(container: HTMLElement, classId: string): HTMLElement {
  const node = container.querySelector<HTMLElement>(`.react-flow__node[data-id="${classId}"]`);
  if (node === null) throw new Error(`class ${classId} is not on the canvas`);
  return node;
}

export async function readSaved(): Promise<ClassDiagram> {
  const [summary] = await repository.list();
  const diagram = summary === undefined ? undefined : await repository.get(summary.id);
  if (diagram?.type !== "class") throw new Error("The class diagram was not saved.");
  return diagram;
}

function nextFrame(): Promise<void> {
  return new Promise((resolve) => {
    requestAnimationFrame(() => {
      resolve();
    });
  });
}

/** d3 のドラッグと同じ順にマウスのイベントを送る。 */
export async function dragBy(container: HTMLElement, id: string, dx: number, dy: number) {
  const node = nodeOf(container, id);
  const header = node.querySelector(".class-diagram-card-header, .class-namespace-label") ?? node;
  const bounds = header.getBoundingClientRect();
  const start = { x: bounds.x + bounds.width / 2, y: bounds.y + bounds.height / 2 };
  const init = (step: number, buttons: number): MouseEventInit => ({
    bubbles: true,
    button: 0,
    buttons,
    cancelable: true,
    clientX: start.x + (dx * step) / 8,
    clientY: start.y + (dy * step) / 8,
    view: window,
  });
  header.dispatchEvent(new MouseEvent("mousedown", init(0, 1)));
  for (let step = 1; step <= 8; step += 1) {
    window.dispatchEvent(new MouseEvent("mousemove", init(step, 1)));
    // oxlint-disable-next-line no-await-in-loop
    await nextFrame();
  }
  window.dispatchEvent(new MouseEvent("mouseup", init(8, 0)));
}

/** 右の点から、相手の箱の真ん中までドラッグする。 */
export async function connect(container: HTMLElement, fromId: string, toId: string) {
  const handle = nodeOf(container, fromId).querySelector<HTMLElement>(".react-flow__handle-right")!;
  const from = handle.getBoundingClientRect();
  const to = nodeOf(container, toId).getBoundingClientRect();
  const init = (step: number): MouseEventInit => ({
    bubbles: true,
    button: 0,
    buttons: 1,
    cancelable: true,
    clientX: from.x + 4 + ((to.x + to.width / 2 - from.x - 4) * step) / 8,
    clientY: from.y + 4 + ((to.y + to.height / 2 - from.y - 4) * step) / 8,
    view: window,
  });
  handle.dispatchEvent(new MouseEvent("mousedown", init(0)));
  for (let step = 1; step <= 8; step += 1) {
    document.dispatchEvent(new MouseEvent("mousemove", init(step)));
    // oxlint-disable-next-line no-await-in-loop
    await nextFrame();
  }
  document.dispatchEvent(new MouseEvent("mouseup", init(8)));
}

export function positionOf(diagram: ClassDiagram, classId: string) {
  return diagram.classModel.classes.find((item) => item.id === classId)?.position;
}

export function readNotes(): Promise<readonly ClassDiagramNote[]> {
  return readSaved().then((diagram) => diagram.classModel.notes ?? []);
}
