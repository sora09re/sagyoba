import { describe, expect, it } from "vite-plus/test";
import {
  fromC4EdgeLabel,
  fromC4GroupLabel,
  fromC4NodeLabel,
  inferC4Mode,
  readFlowchartModeComment,
} from "./c4-mermaid-import";
import { resolveFlowchartNodeKind } from "./flowchart-node-kinds";

const containerKind = resolveFlowchartNodeKind("c4-container");
const databaseKind = resolveFlowchartNodeKind("c4-database");
const personKind = resolveFlowchartNodeKind("c4-person");

describe("C4 Mermaid labels", () => {
  it("splits a node label into the name, the technology and the description", () => {
    expect(containerKind).toBeDefined();
    expect(fromC4NodeLabel("API\n[コンテナ: Node.js]\n注文を受け付ける", containerKind!)).toEqual({
      description: "注文を受け付ける",
      label: "API",
      technology: "Node.js",
    });
    expect(fromC4NodeLabel("注文 DB\n[コンテナ]", databaseKind!)).toEqual({ label: "注文 DB" });
    expect(fromC4NodeLabel("顧客\n[人]\n商品を\n注文する", personKind!)).toEqual({
      description: "商品を\n注文する",
      label: "顧客",
    });
  });

  it("keeps a label without the type line as the name", () => {
    expect(fromC4NodeLabel("API", containerKind!)).toEqual({ label: "API" });
  });

  it("splits the technology on the last line of an edge label", () => {
    expect(fromC4EdgeLabel("注文を送る\n[HTTPS]")).toEqual({
      label: "注文を送る",
      technology: "HTTPS",
    });
    expect(fromC4EdgeLabel("[SQL]")).toEqual({ label: "", technology: "SQL" });
    expect(fromC4EdgeLabel("注文を送る")).toEqual({ label: "注文を送る" });
  });

  it("removes the boundary type from group labels", () => {
    expect(fromC4GroupLabel("注文システム [ソフトウェアシステム]", "c4-container")).toEqual({
      label: "注文システム",
    });
    expect(fromC4GroupLabel("API [コンテナ]", "c4-component")).toEqual({ label: "API" });
    expect(fromC4GroupLabel("審査 [チーム]", "c4-container")).toEqual({ label: "審査 [チーム]" });
  });

  it("splits a deployment node label into the name and the technology", () => {
    expect(
      fromC4GroupLabel("API サーバー [デプロイメントノード: Amazon ECS]", "c4-deployment"),
    ).toEqual({ label: "API サーバー", technology: "Amazon ECS" });
    expect(fromC4GroupLabel("本番 [デプロイメントノード]", "c4-deployment")).toEqual({
      label: "本番",
    });
    expect(fromC4GroupLabel("AWS", "c4-deployment")).toEqual({ label: "AWS" });
  });

  it("splits the number of instances after the deployment node type", () => {
    expect(
      fromC4GroupLabel("Backend Container [デプロイメントノード: Docker] x1..10", "c4-deployment"),
    ).toEqual({ instances: "1..10", label: "Backend Container", technology: "Docker" });
    expect(fromC4GroupLabel("Web サーバー [デプロイメントノード] x4", "c4-deployment")).toEqual({
      instances: "4",
      label: "Web サーバー",
    });
  });

  it("reads a subgraph with the c4Group class as a group, not a deployment node", () => {
    expect(fromC4GroupLabel("Amazon Web Services", "c4-deployment", ["c4Group"])).toEqual({
      kind: "group",
      label: "Amazon Web Services",
    });
    expect(
      fromC4GroupLabel("Big Bank [デプロイメントノード]", "c4-deployment", ["c4Group"]),
    ).toEqual({ kind: "group", label: "Big Bank [デプロイメントノード]" });
  });

  it("keeps landscape group labels as they are", () => {
    expect(fromC4GroupLabel("サンプル商店", "c4-landscape")).toEqual({ label: "サンプル商店" });
    expect(fromC4GroupLabel("営業部 [ソフトウェアシステム]", "c4-landscape")).toEqual({
      label: "営業部 [ソフトウェアシステム]",
    });
  });
});

describe("C4 mode in Mermaid", () => {
  it("reads the mode comment", () => {
    expect(readFlowchartModeComment("flowchart LR\n  %% sagyoba-mode: c4-component")).toBe(
      "c4-component",
    );
    expect(readFlowchartModeComment("flowchart LR\n  %% sagyoba-mode: unknown")).toBe(undefined);
  });

  it("infers the stage from the C4 kinds", () => {
    expect(inferC4Mode([undefined])).toBeUndefined();
    expect(inferC4Mode([personKind, resolveFlowchartNodeKind("c4-system")])).toBe("c4-context");
    expect(inferC4Mode([personKind, containerKind])).toBe("c4-container");
    expect(inferC4Mode([containerKind, resolveFlowchartNodeKind("c4-component")])).toBe(
      "c4-component",
    );
  });
});
