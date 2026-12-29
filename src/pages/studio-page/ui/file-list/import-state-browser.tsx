import { MantineProvider } from "@mantine/core";
import { createRoot } from "react-dom/client";
import { page, userEvent } from "vite-plus/test/browser/context";
import { expect, it } from "vite-plus/test";
import { StudioPage } from "../studio-page";
import { createIndexedDbFileRepository } from "../../../../entities/flowchart";
import "@mantine/core/styles.css";
import "../studio-page.css";

it("imports a state diagram through the modal and persists canvas edits", async () => {
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);
  const repository = createIndexedDbFileRepository();
  const title = `State import ${crypto.randomUUID()}`;
  let createdId = "";
  try {
    root.render(
      <MantineProvider>
        <StudioPage />
      </MantineProvider>,
    );
    await page.getByRole("button", { name: "Mermaid からインポート", exact: true }).click();
    await page
      .getByRole("textbox", { name: "Mermaid コード", exact: true })
      .fill("stateDiagram-v2\nA\nnote right of A: note");
    await page.getByRole("button", { name: "インポート", exact: true }).click();
    await expect.element(page.getByRole("alert")).toMatchTextContent("ノート");
    await page.getByRole("textbox", { name: "タイトル", exact: true }).fill(title);
    await page
      .getByRole("textbox", { name: "Mermaid コード", exact: true })
      .fill(
        'stateDiagram-v2\n[*] --> Idle\nstate "待機" as Idle\nIdle --> Done: submit [ready] / save()\nDone --> [*]',
      );
    await page.getByRole("button", { name: "インポート", exact: true }).click();
    await expect.element(page.getByRole("dialog")).not.toBeInTheDocument();
    await expect
      .poll(async () => {
        createdId = (await repository.list())
          .filter((diagram) => diagram.title === title)
          .map((diagram) => diagram.id)
          .join("");
        return createdId;
      })
      .not.toBe("");
    await expect
      .poll(() => container.querySelectorAll(".react-flow__node-state-node").length)
      .toBe(4);
    await page.getByRole("group", { name: "状態 待機", exact: true }).click();
    await page.getByRole("button", { name: "選んだものを編集する" }).click();
    const name = page.getByRole("textbox", { name: "状態名", exact: true }).first();
    await name.fill("受付待ち");
    await userEvent.keyboard("{Enter}");
    await expect
      .poll(() => repository.get(createdId))
      .toMatchObject({
        type: "state",
        stateModel: {
          states: [
            expect.anything(),
            expect.objectContaining({ label: "受付待ち" }),
            expect.anything(),
            expect.anything(),
          ],
          transitions: [
            expect.anything(),
            expect.objectContaining({ label: "submit", guard: "ready", action: "save()" }),
            expect.anything(),
          ],
        },
      });
    root.render(false);
    await expect
      .poll(() => container.querySelectorAll(".react-flow__node-state-node").length)
      .toBe(0);
    root.render(
      <MantineProvider>
        <StudioPage />
      </MantineProvider>,
    );
    await expect
      .element(page.getByRole("group", { name: "状態 受付待ち", exact: true }))
      .toBeVisible();
  } finally {
    root.unmount();
    container.remove();
    await repository.delete(createdId);
  }
});
