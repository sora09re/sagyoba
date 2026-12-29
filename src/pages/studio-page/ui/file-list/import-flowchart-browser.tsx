import { MantineProvider } from "@mantine/core";
import { createRoot } from "react-dom/client";
import { page, userEvent } from "vite-plus/test/browser/context";
import { expect, it } from "vite-plus/test";
import { StudioPage } from "../studio-page";
import { createIndexedDbFileRepository } from "../../../../entities/flowchart";
import "@mantine/core/styles.css";
import "../studio-page.css";

it("imports through the UI, persists a new editable diagram, and keeps invalid input open", async () => {
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);
  const repository = createIndexedDbFileRepository();
  const title = `Import browser test ${crypto.randomUUID()}`;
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
      .fill("flowchart TD\nA[broken");
    await page.getByRole("button", { name: "インポート", exact: true }).click();
    await expect.element(page.getByRole("alert")).toBeVisible();
    await page.getByRole("textbox", { name: "タイトル", exact: true }).fill(title);
    await page
      .getByRole("textbox", { name: "Mermaid コード", exact: true })
      .fill("flowchart LR\nA[開始] -->|次へ| B[終了]");
    await page.getByRole("button", { name: "インポート", exact: true }).click();
    await expect
      .poll(async () => {
        const summaries = await repository.list();
        createdId = summaries
          .filter((diagram) => diagram.title === title)
          .map((diagram) => diagram.id)
          .join("");
        return createdId;
      })
      .not.toBe("");
    const saved = await repository.get(createdId);
    expect(saved?.type).toBe("flowchart");
    expect(saved).toMatchObject({
      nodes: [
        expect.objectContaining({ label: "開始" }),
        expect.objectContaining({ label: "終了" }),
      ],
      edges: [expect.objectContaining({ label: "次へ" })],
    });
    await expect.poll(() => container.querySelectorAll(".react-flow__node").length).toBe(2);
    await expect.element(page.getByRole("dialog")).not.toBeInTheDocument();
    root.render(false);
    await expect.poll(() => container.querySelectorAll(".react-flow__node").length).toBe(0);
    root.render(
      <MantineProvider>
        <StudioPage />
      </MantineProvider>,
    );
    await expect.poll(() => container.querySelectorAll(".react-flow__node").length).toBe(2);
  } finally {
    root.unmount();
    container.remove();
    await repository.delete(createdId);
  }
});

it("imports an ER diagram and persists attribute edits after reopening", async () => {
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);
  const repository = createIndexedDbFileRepository();
  const title = `ER import ${crypto.randomUUID()}`;
  let createdId = "";
  try {
    root.render(
      <MantineProvider>
        <StudioPage />
      </MantineProvider>,
    );
    await page.getByRole("button", { name: "Mermaid からインポート", exact: true }).click();
    await page.getByRole("textbox", { name: "タイトル", exact: true }).fill(title);
    await page
      .getByRole("textbox", { name: "Mermaid コード", exact: true })
      .fill(
        "erDiagram\nCUSTOMER ||--o{ ORDER : places\nCUSTOMER {\nint id PK\n}\nORDER {\nint customer_id PK, FK\n}",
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
    expect(await repository.get(createdId)).toMatchObject({
      type: "er",
      erModel: {
        entities: [
          expect.objectContaining({ name: "CUSTOMER" }),
          expect.objectContaining({ name: "ORDER" }),
        ],
        relationships: [expect.objectContaining({ label: "places", identifying: true })],
      },
    });
    await page.getByText("CUSTOMER", { exact: true }).click();
    await page.getByRole("textbox", { name: "属性名", exact: true }).fill("customer_pk");
    await userEvent.keyboard("{Enter}");
    await expect
      .poll(async () => {
        const saved = await repository.get(createdId);
        return saved;
      })
      .toMatchObject({
        erModel: {
          entities: [
            expect.objectContaining({
              attributes: [expect.objectContaining({ name: "customer_pk" })],
            }),
            expect.anything(),
          ],
        },
      });
    root.render(false);
    await expect.element(page.getByText("ORDER", { exact: true })).not.toBeInTheDocument();
    root.render(
      <MantineProvider>
        <StudioPage />
      </MantineProvider>,
    );
    await expect.element(page.getByText("customer_pk", { exact: true })).toBeInTheDocument();
  } finally {
    root.unmount();
    container.remove();
    await repository.delete(createdId);
  }
});
