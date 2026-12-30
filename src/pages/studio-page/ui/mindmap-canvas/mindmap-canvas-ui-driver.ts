import { expect } from "vite-plus/test";
import { page } from "vite-plus/test/browser/context";
import {
  createIndexedDbFileRepository,
  toMindmapArrangement,
  type MindmapArrangement,
  type MindmapModel,
  type MindmapTopic,
} from "../../../../entities/flowchart";

export const repository = createIndexedDbFileRepository();

function toOutline({ children, label }: MindmapTopic): string {
  return children.length === 0
    ? label
    : `${label}(${children.map((child) => toOutline(child)).join(" ")})`;
}

async function readMindmap(): Promise<MindmapModel> {
  const [summary] = await repository.list();
  const diagram = summary === undefined ? undefined : await repository.get(summary.id);
  if (diagram?.type !== "mindmap") throw new Error("The mind map was not saved.");
  return diagram.mindmapModel;
}

export async function readArrangement(): Promise<MindmapArrangement> {
  return toMindmapArrangement(await readMindmap());
}

async function readOutline(): Promise<string> {
  const { root } = await readMindmap();
  return root === undefined ? "" : toOutline(root);
}

export function expectOutline(outline: string): Promise<void> {
  return expect.poll(readOutline).toBe(outline);
}

export function topicBox(label: string) {
  return page.getByRole("group", { name: `トピック ${label}`, exact: true });
}

export function readPlace(label: string): readonly number[] {
  const { x, y } = topicBox(label).element().getBoundingClientRect();
  return [x, y];
}

export function nextFrame(): Promise<void> {
  return new Promise((resolve) => {
    requestAnimationFrame(() => {
      resolve();
    });
  });
}

export async function waitForStillCanvas(label: string): Promise<void> {
  let previous = "";
  let stillCount = 0;
  await expect
    .poll(() => {
      const current = readPlace(label).join(",");
      stillCount = current === previous ? stillCount + 1 : 0;
      previous = current;
      return stillCount;
    })
    .toBeGreaterThanOrEqual(3);
}

export async function dragOver(label: string, target: string, ratio: number): Promise<() => void> {
  await waitForStillCanvas(label);
  const from = topicBox(label).element();
  const start = from.getBoundingClientRect();
  const end = topicBox(target).element().getBoundingClientRect();
  const origin = { x: start.x + start.width / 2, y: start.y + start.height / 2 };
  const destination = { x: end.x + end.width / 2, y: end.y + end.height * ratio };
  const send = (receiver: EventTarget, type: string, step: number) => {
    receiver.dispatchEvent(
      new MouseEvent(type, {
        bubbles: true,
        buttons: type === "mouseup" ? 0 : 1,
        cancelable: true,
        clientX: origin.x + ((destination.x - origin.x) * step) / 8,
        clientY: origin.y + ((destination.y - origin.y) * step) / 8,
        view: window,
      }),
    );
  };
  send(from, "mousedown", 0);
  for (let step = 1; step <= 8; step += 1) {
    send(window, "mousemove", step);
    // oxlint-disable-next-line no-await-in-loop
    await nextFrame();
  }
  return () => {
    send(window, "mouseup", 8);
  };
}

export function isOverlapping(left: Element, right: Element): boolean {
  const cover = left.getBoundingClientRect();
  const box = right.getBoundingClientRect();
  return (
    box.left < cover.right &&
    cover.left < box.right &&
    box.top < cover.bottom &&
    cover.top < box.bottom
  );
}

export function findTopicsUnder(element: Element): readonly string[] {
  return [...document.querySelectorAll(".mindmap-topic")]
    .filter((topic) => isOverlapping(topic, element))
    .map((topic) => topic.textContent);
}
