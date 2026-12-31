import { MantineProvider } from "@mantine/core";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser/context";
import { createIndexedDbFileRepository, generateDiagramMermaid } from "../../../entities/flowchart";
import { StudioPage } from "./studio-page";
import "@mantine/core/styles.css";
import "./studio-page.css";

const repository = createIndexedDbFileRepository();
let cleanup = () => {};

beforeEach(async () => {
  await page.viewport(1400, 900);
  const summaries = await repository.list();
  await Promise.all(summaries.map((summary) => repository.delete(summary.id)));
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
});

afterEach(() => {
  vi.restoreAllMocks();
  cleanup();
});

async function readOnlyDiagram() {
  const [summary] = await repository.list();
  return summary === undefined ? undefined : repository.get(summary.id);
}

async function readLastNode() {
  const diagram = await readOnlyDiagram();
  return diagram?.type === "flowchart" ? diagram.nodes.at(-1) : undefined;
}

async function readMermaidCode(): Promise<string> {
  const diagram = await readOnlyDiagram();
  return diagram === undefined ? "" : generateDiagramMermaid(diagram);
}

const edit = () => page.getByRole("button", { name: "選んだものを編集する" }).click();

async function choose(kind: string) {
  await page.getByRole("button", { name: "新規作成", exact: true }).click();
  await page.getByRole("radio", { name: kind, exact: true }).click();
}

it("lists every kind at one level with a sample of each diagram", async () => {
  await page.getByRole("button", { name: "新規作成", exact: true }).click();

  await expect
    .poll(() =>
      [...document.querySelectorAll("[role=dialog] [role=radio]")].map((radio) =>
        radio.getAttribute("aria-label"),
      ),
    )
    .toEqual([
      "AI との会話",
      "ノート（Markdown）",
      "スクラップ",
      "カンバン",
      "テーブル",
      "PR の差分",
      "フローチャート",
      "シーケンス図",
      "クラス図",
      "ER 図",
      "状態遷移図",
      "DFD（データフロー図）",
      "C4 システムランドスケープ",
      "C4 システムコンテキスト",
      "C4 コンテナ",
      "C4 コンポーネント",
      "C4 デプロイメント",
    ]);
  // どの見本にも、図か、カンバンや表の列か、スクラップの投稿がある。
  await expect
    .poll(
      () =>
        [...document.querySelectorAll(".create-diagram-option")].filter(
          (option) =>
            option.querySelector(
              "svg, .kanban-sample strong, .table-sample strong, .scrap-sample p",
            ) === null,
        ).length,
      { timeout: 10_000 },
    )
    .toBe(0);

  // 選ぶと、大きな見本とタイトルが変わる。
  await page.getByRole("radio", { name: "ER 図" }).click();
  await expect.element(page.getByRole("textbox", { name: "タイトル" })).toHaveValue("ER 図");
  await expect
    .poll(() => document.querySelector(".create-diagram-preview")?.textContent)
    .toContain("USER");
});

it("creates a chat with AI by default", async () => {
  await page.getByRole("button", { name: "新規作成", exact: true }).click();
  await page.getByRole("button", { name: "作成", exact: true }).click();

  await expect.poll(readOnlyDiagram).toMatchObject({
    text: "# 会話\n\n<!-- sagyoba-mode: chat -->\n",
    title: "会話",
    type: "markdown",
  });
});

it("keeps the title and the create button on a small screen, above the keyboard", async () => {
  await page.viewport(390, 664);
  await page.getByRole("button", { name: "メニューを表示", exact: true }).click();
  await page.getByRole("button", { name: "新規作成", exact: true }).click();
  const create = page.getByRole("button", { name: "作成", exact: true });
  const readBottom = () => create.element().getBoundingClientRect().bottom;

  await expect.element(page.getByRole("button", { name: "キャンセル" })).not.toBeInTheDocument();
  await expect.poll(readBottom).toBeGreaterThan(600);
  expect(readBottom()).toBeLessThanOrEqual(664);

  // 見本だけがスクロールし、最後の種類も選べる。
  await page.getByRole("radio", { name: "C4 デプロイメント" }).click();
  expect(readBottom()).toBeLessThanOrEqual(664);

  // キーボードが画面の下の 300px を隠す。
  vi.spyOn(VisualViewport.prototype, "height", "get").mockReturnValue(364);
  window.visualViewport?.dispatchEvent(new Event("resize"));
  await expect.poll(readBottom).toBeLessThanOrEqual(364);
  await create.click();
  await expect.poll(readOnlyDiagram).toMatchObject({ mode: "c4-deployment" });
});

it("creates an empty flowchart", async () => {
  await choose("フローチャート");
  await page.getByRole("button", { name: "作成", exact: true }).click();

  await expect.poll(readOnlyDiagram).toMatchObject({
    mode: "standard",
    nodes: [],
    title: "フローチャート",
    type: "flowchart",
  });
});

it("creates a C4 container diagram, adds an element and shows the boundary", async () => {
  await choose("C4 コンテナ");
  await expect
    .element(page.getByRole("textbox", { name: "タイトル" }))
    .toHaveValue("コンテナ図: 注文システム");
  await page.getByRole("button", { name: "作成", exact: true }).click();

  await expect.element(page.getByText("[コンテナ: React]", { exact: true })).toBeVisible();
  await expect
    .element(page.getByRole("button", { name: "グループ「注文システム」" }))
    .toMatchTextContent("注文システム[ソフトウェアシステム]");

  await page.getByRole("button", { name: "ノードを追加" }).click();
  await expect
    .poll(readLastNode)
    .toMatchObject({ kind: "c4-person", label: "利用者", shape: "terminal" });

  await expect
    .poll(readMermaidCode)
    .toContain('subgraph group_1["注文システム [ソフトウェアシステム]"]');
  const code = await readMermaidCode();
  expect(code).toContain('title: "コンテナ図: 注文システム"');
  expect(code).toContain("[コンテナ: React]");
  expect(code).toContain('|"注文を送る<br/>[JSON/HTTPS]"|');
  expect(code).toContain("classDef c4Container fill:#438dd5");
});

it("creates a C4 deployment diagram with nested deployment nodes", async () => {
  await choose("C4 デプロイメント");
  await expect
    .element(page.getByRole("textbox", { name: "タイトル" }))
    .toHaveValue("デプロイメント図: 注文システム - 本番環境");
  await page.getByRole("button", { name: "作成", exact: true }).click();

  await expect
    .element(page.getByRole("button", { name: "グループ「API サーバー」" }))
    .toMatchTextContent("API サーバー[デプロイメントノード: Amazon ECS]");
  await expect
    .element(page.getByText("[インフラノード: Application Load Balancer]", { exact: true }))
    .toBeVisible();
  // デプロイメントノードではないまとまりは、点線のグループの枠にし、名前だけを出す。
  await expect
    .element(page.getByRole("button", { name: "グループ「Amazon Web Services」" }))
    .toMatchTextContent(/^Amazon Web Services$/u);
  await expect.element(page.getByLabelText("台数 x2")).toMatchTextContent("x2");

  // キャンバスでデプロイメントノードを選び、台数を変える。
  await page.getByRole("button", { name: "グループ「API サーバー」" }).click();
  await edit();
  await page.getByRole("textbox", { name: "台数" }).fill("x 1..10");
  await userEvent.keyboard("{Enter}");
  await expect.element(page.getByLabelText("台数 x1..10")).toMatchTextContent("x1..10");

  await expect.element(page.getByRole("textbox", { name: "タイトル" })).toHaveValue("API サーバー");
  await page.getByRole("textbox", { name: "技術" }).fill("Docker");
  await userEvent.keyboard("{Enter}");
  await expect
    .element(page.getByRole("button", { name: "グループ「API サーバー」" }))
    .toMatchTextContent("API サーバー[デプロイメントノード: Docker]");

  await expect
    .poll(readMermaidCode)
    .toContain('subgraph group_4["API サーバー [デプロイメントノード: Docker] x1..10"]');
  const code = await readMermaidCode();
  expect(code).toContain("%% sagyoba-mode: c4-deployment");
  expect(code).toContain("classDef c4DeploymentNode fill:none,stroke:#444444,color:#444444");
  expect(code).toContain("class node_2 c4InfrastructureNode");
  expect(code).toContain('subgraph group_6["Amazon Web Services"]');
  expect(code).toContain("class group_6 c4Group");
});

it("creates a C4 system landscape diagram with a scope group", async () => {
  await choose("C4 システムランドスケープ");
  await page.getByRole("button", { name: "作成", exact: true }).click();

  await expect
    .element(page.getByRole("button", { name: "グループ「サンプル商店」" }))
    .toMatchTextContent(/^サンプル商店$/u);

  await page.getByRole("button", { name: "グループ「サンプル商店」" }).click();
  await edit();
  await expect.element(page.getByRole("combobox", { name: "親グループ" })).toBeVisible();
  await page.getByRole("button", { name: "グループを解除" }).click();
  await expect
    .element(page.getByRole("button", { name: "グループ「サンプル商店」" }))
    .not.toBeInTheDocument();
  // 解除したグループの欄は、一緒に消える。
  await expect
    .element(page.getByRole("region", { name: "選んだものの編集" }))
    .not.toBeInTheDocument();
});

it("does not offer groups in a C4 system context diagram", async () => {
  await choose("C4 システムコンテキスト");
  await page.getByRole("button", { name: "作成", exact: true }).click();

  await expect.element(page.getByText("[ソフトウェアシステム]").first()).toBeVisible();

  await page.getByText("注文システム", { exact: true }).click();
  await edit();
  await expect.element(page.getByRole("textbox", { name: "名前" })).toHaveValue("注文システム");
  await expect.element(page.getByRole("combobox", { name: "境界" })).not.toBeInTheDocument();
  await expect
    .element(page.getByRole("button", { name: "グループにする" }))
    .not.toBeInTheDocument();
});

it("asks for a PR URL instead of a title, and needs a connection to ask AI for the diff", async () => {
  await choose("PR の差分");
  await expect.element(page.getByRole("textbox", { name: "タイトル" })).not.toBeInTheDocument();
  await expect
    .poll(() => document.querySelector(".create-diagram-preview")?.textContent)
    .toContain("else backorder(order);");

  const url = page.getByRole("textbox", { name: "PR の URL" });
  await url.fill("https://github.com/acme/shop/issues/1");
  await expect.element(page.getByText("GitHub の PR の URL を貼ってください。")).toBeVisible();

  await url.fill("https://github.com/acme/shop/pull/12");
  await expect
    .element(page.getByText("GitHub の PR の URL を貼ってください。"))
    .not.toBeInTheDocument();
  await expect.element(page.getByText("つながっていないため、AI に頼めません。")).toBeVisible();
  await expect.element(page.getByRole("button", { name: "作成", exact: true })).toBeDisabled();
});
