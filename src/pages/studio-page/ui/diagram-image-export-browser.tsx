import { MantineProvider } from "@mantine/core";
import { createRoot, type Root } from "react-dom/client";
import { page } from "vite-plus/test/browser/context";
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { createIndexedDbFileRepository } from "../../../entities/flowchart";
import { captureDownloads, toFirstDownload } from "./diagram-canvas/image-download-capture";
import { StudioPage } from "./studio-page";
import "@mantine/core/styles.css";
import "./studio-page.css";

describe("ER 図とシーケンス図の画像の書き出し", () => {
  let root: Root | undefined;

  beforeEach(clearDiagrams);

  afterEach(async () => {
    root?.unmount();
    vi.restoreAllMocks();
    document.body.innerHTML = "";
    await clearDiagrams();
  });

  it("ER 図の画像では、選択を外して入力欄を写さない", async () => {
    root = renderStudio();
    await importErDiagram();
    await page.getByText("CUSTOMER", { exact: true }).click();
    await expect.element(page.getByRole("textbox", { name: "属性名" })).toHaveValue("id");

    const saved = captureDownloads();
    await page.getByRole("button", { name: "図を PNG で保存" }).click();
    await expect.poll(() => saved.length, { timeout: 10_000 }).toBe(1);

    expect(toFirstDownload(saved).blob.type).toBe("image/png");
    await expect.element(page.getByRole("textbox", { name: "属性名" })).not.toBeInTheDocument();
    expect(document.querySelector(".er-attribute-row")?.textContent).toBe("PKidint");
  });

  it("シーケンス図の画像は、描いた要素の範囲で切り、右の余白を入れない", async () => {
    root = renderStudio();
    await page.getByRole("button", { name: "新規作成", exact: true }).click();
    await page.getByRole("dialog").getByRole("radio", { name: "シーケンス図" }).click();
    await page.getByRole("dialog").getByRole("button", { name: "作成" }).click();
    await expect.poll(() => document.querySelectorAll(".sequence-message").length).toBe(2);
    const svg = await findElement(".sequence-diagram-scroll-content > svg");
    const participants = [...document.querySelectorAll(".sequence-participant-node")].map((node) =>
      node.getBoundingClientRect(),
    );
    const contentWidth =
      Math.max(...participants.map((box) => box.right)) -
      Math.min(...participants.map((box) => box.left));
    const saved = captureDownloads();

    await page.getByRole("button", { name: "図を PNG で保存" }).click();
    await expect.poll(() => saved.length, { timeout: 10_000 }).toBe(1);
    const image = await createImageBitmap(toFirstDownload(saved).blob);
    const scale = image.width / (contentWidth + 64);

    // 幅は、参加者の左端から右端に、両側の余白 32px を足した大きさになる。
    expect(scale).toBeGreaterThanOrEqual(1.99);
    expect(scale).toBeLessThanOrEqual(Math.max(2, devicePixelRatio) + 0.05);
    expect(image.width / scale).toBeLessThan(svg.getBoundingClientRect().width);
  });
});

const repository = createIndexedDbFileRepository();

async function clearDiagrams() {
  const summaries = await repository.list();
  await Promise.all(summaries.map((summary) => repository.delete(summary.id)));
}

function renderStudio(): Root {
  const container = document.createElement("div");
  document.body.append(container);
  const nextRoot = createRoot(container);
  nextRoot.render(
    <MantineProvider>
      <StudioPage />
    </MantineProvider>,
  );
  return nextRoot;
}

async function importErDiagram() {
  await page.getByRole("button", { name: "Mermaid からインポート", exact: true }).click();
  await page
    .getByRole("textbox", { name: "Mermaid コード", exact: true })
    .fill(
      "erDiagram\nCUSTOMER ||--o{ ORDER : places\nCUSTOMER {\nint id PK\n}\nORDER {\nint customer_id FK\n}",
    );
  await page.getByRole("button", { name: "インポート", exact: true }).click();
  await expect.poll(() => document.querySelectorAll(".er-entity-node").length).toBe(2);
}

async function findElement(selector: string): Promise<Element> {
  await expect.poll(() => document.querySelector(selector) !== null).toBe(true);
  const element = document.querySelector(selector);
  if (element === null) throw new Error(`${selector} が見つかりません。`);
  return element;
}
