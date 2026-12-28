import { MantineProvider } from "@mantine/core";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, it } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser/context";
import { createIndexedDbFileRepository } from "../../../../features/studio-file";
import type { ErDiagramModel } from "../../../../entities/er-diagram";
import { StudioPage } from "../studio-page";
import "@mantine/core/styles.css";
import "../studio-page.css";

/** ER 図の主な操作を、ユーザーと同じ操作で確かめる。 */

const repository = createIndexedDbFileRepository();

const source = `erDiagram
  CUSTOMER ||--o{ ORDER : places
  CUSTOMER {
    int id PK
  }
  PRODUCT
  ORDER }|..|| ADDRESS : "ships to"`;

let cleanup = () => {};

beforeEach(async () => {
  await page.viewport(1400, 900);
  const summaries = await repository.list();
  await Promise.all(summaries.map((summary) => repository.delete(summary.id)));
});

afterEach(() => {
  cleanup();
});

async function renderImported(): Promise<HTMLElement> {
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
  await expect.poll(() => container.querySelectorAll(".er-entity-node").length).toBe(4);
  await expect.poll(() => container.querySelectorAll(".react-flow__edge-path").length).toBe(2);
  return container;
}

async function readModel(): Promise<ErDiagramModel> {
  const [summary] = await repository.list();
  const diagram = summary === undefined ? undefined : await repository.get(summary.id);
  if (diagram?.type !== "er") throw new Error("no ER diagram");
  return diagram.erModel;
}

async function findEntity(name: string) {
  const entity = (await readModel()).entities.find((item) => item.name === name);
  if (entity === undefined) throw new Error(`${name} is missing`);
  return entity;
}

function entityOf(name: string): HTMLElement {
  const node = [...document.querySelectorAll<HTMLElement>(".er-entity-node")].find(
    (element) => element.querySelector(".er-entity-name")?.textContent === name,
  );
  if (node === undefined) throw new Error(`${name} is not on the canvas`);
  return node;
}

function nextFrame(): Promise<void> {
  return new Promise((resolve) => {
    requestAnimationFrame(() => {
      resolve();
    });
  });
}

/** d3 のドラッグと同じ順にマウスのイベントを送る。 */
async function dragBetween(handle: Element, target: Element) {
  const from = handle.getBoundingClientRect();
  const to = target.getBoundingClientRect();
  const start = { x: from.x + from.width / 2, y: from.y + from.height / 2 };
  const end = { x: to.x + to.width / 2, y: to.y + to.height / 2 };
  const init = (step: number): MouseEventInit => ({
    bubbles: true,
    button: 0,
    buttons: 1,
    cancelable: true,
    clientX: start.x + ((end.x - start.x) * step) / 8,
    clientY: start.y + ((end.y - start.y) * step) / 8,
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

function isOverlapping(left: DOMRect, right: DOMRect): boolean {
  return (
    left.left < right.right &&
    right.left < left.right &&
    left.top < right.bottom &&
    right.top < left.bottom
  );
}

it("draws cardinalities on both ends and dashes only non-identifying relationships", async () => {
  const container = await renderImported();
  const symbols = [...container.querySelectorAll<SVGElement>(".er-cardinality-symbol")].map(
    (symbol) => symbol.dataset.cardinality,
  );
  expect(symbols).toEqual(["one", "zero-or-more", "one-or-more", "one"]);
  const dashes = [...container.querySelectorAll<SVGPathElement>(".react-flow__edge-path")].map(
    (path) => path.style.strokeDasharray !== "",
  );
  expect(dashes).toEqual([false, true]);
});

it("connects by dropping on another entity and edits the new relationship", async () => {
  await renderImported();
  await dragBetween(
    entityOf("PRODUCT").querySelector(".react-flow__handle-right")!,
    entityOf("ORDER"),
  );
  await expect.poll(async () => (await readModel()).relationships).toHaveLength(3);
  const [product, order] = await Promise.all([findEntity("PRODUCT"), findEntity("ORDER")]);
  expect((await readModel()).relationships[2]).toMatchObject({
    fromEntityId: product.id,
    toEntityId: order.id,
  });
  await page.getByRole("button", { name: "選んだものを編集する" }).click();
  await page.getByRole("textbox", { name: "ラベル", exact: true }).fill("is in");
  await userEvent.keyboard("{Enter}");
  await expect.element(page.getByRole("button", { name: "関係 is in" })).toBeInTheDocument();
});

it("edits an entity in place, deletes it with its relationships, and undoes it", async () => {
  await renderImported();
  await userEvent.click(entityOf("ORDER"));
  await page.getByRole("button", { name: "属性を追加" }).click();
  await page.getByRole("textbox", { name: "エンティティ名" }).first().fill("PURCHASE");
  await userEvent.keyboard("{Enter}");
  await expect.poll(async () => (await findEntity("PURCHASE")).attributes).toHaveLength(1);

  await userEvent.keyboard("{Delete}");
  await expect.poll(async () => (await readModel()).relationships).toHaveLength(0);
  expect((await readModel()).entities).toHaveLength(3);
  await page.getByRole("button", { name: "元に戻す", exact: true }).first().click();
  await expect.poll(async () => (await readModel()).relationships).toHaveLength(2);
});

it("arranges entities without overlaps", async () => {
  await renderImported();
  await page.getByRole("button", { name: "自動整列" }).click();
  const boxes = [...document.querySelectorAll(".er-entity-node")].map((node) =>
    node.getBoundingClientRect(),
  );
  const overlaps = boxes.flatMap((box, index) =>
    boxes.slice(index + 1).filter((other) => isOverlapping(box, other)),
  );
  expect(overlaps).toHaveLength(0);
});
