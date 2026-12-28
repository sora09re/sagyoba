import { MantineProvider } from "@mantine/core";
import { createRoot } from "react-dom/client";
import { expect } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser/context";
import {
  createIndexedDbFileRepository,
  generateDiagramMermaid,
  importDiagramMermaid,
} from "../../../features/studio-file";
import { StudioPage } from "./studio-page";
import "@mantine/core/styles.css";
import "./studio-page.css";

const source = `flowchart LR
  subgraph g["倉庫"]
    b["在庫"]
  end
  a["注文"] -->|"確認"| b`;
export const nodeLabel = '[data-id="a"] .flow-node > span';

const repository = createIndexedDbFileRepository();
let cleanup = () => {};

export async function resetStudio(): Promise<void> {
  await page.viewport(1400, 900);
  const summaries = await repository.list();
  await Promise.all(summaries.map((summary) => repository.delete(summary.id)));
}

export function closeStudio(): void {
  cleanup();
}

export async function renderFlowchart({
  code = source,
}: {
  readonly code?: string;
} = {}): Promise<void> {
  await repository.save(await importDiagramMermaid(code));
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
}

export async function clearSelection(): Promise<void> {
  await userEvent.click(findElement(".react-flow__pane"), { position: { x: 20, y: 200 } });
}

export async function waitForLabel(label: string): Promise<void> {
  await expect.poll(() => document.querySelector(label)).not.toBeNull();
}

export function findElement(selector: string) {
  const element = document.querySelector(selector);

  if (element === null) {
    throw new Error(`${selector} was not found.`);
  }

  return page.elementLocator(element);
}

export function heightOf(field: ReturnType<typeof page.getByRole>): number {
  return field.element().getBoundingClientRect().height;
}

export function lineTops(selector: string): readonly number[] {
  const walker = document.createTreeWalker(findElement(selector).element(), NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  const tops = new Set<number>();

  while (walker.nextNode() !== null) {
    range.selectNodeContents(walker.currentNode);

    for (const rect of range.getClientRects()) {
      if (rect.width > 0) {
        tops.add(Math.round(rect.top));
      }
    }
  }

  return [...tops];
}

export async function readSavedMermaid(): Promise<string> {
  const [summary] = await repository.list();
  const file = summary === undefined ? undefined : await repository.get(summary.id);

  if (file === undefined || !("type" in file)) {
    throw new Error("The diagram was not saved.");
  }

  return generateDiagramMermaid(file);
}
