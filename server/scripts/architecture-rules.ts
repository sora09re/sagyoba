import path from "node:path";

export type Dependency = Readonly<{ source: string; target: string }>;
const commonRoot = "../../shared/";
/** 画面との通信の入口だけが使える、通信の道具。 */
const webTools = new Set(["node:events", "node:http", "node:stream", "ws"]);

/** モジュールが持てる層。 */
const layers = new Set(["application", "domain", "infrastructure", "presentation", "public.ts"]);

type Location = Readonly<{ layer: string; module: string }>;
const moduleLocation = (filename: string): Location | undefined => {
  const [root, module, layer] = filename.split("/");
  if (root !== "modules" || module === undefined || layer === undefined) {
    return undefined;
  }
  return { layer, module };
};
/** サーバーの中の道具（src/shared）か、画面と共通の決まり（リポジトリの shared）。どちらも外部処理を含まない。値の形を決める zod も使える。 */
const valueDependency = (target: string): boolean =>
  target.startsWith("shared/") || target.startsWith(commonRoot) || target === "zod";
const innerLayerViolation = (
  from: Location,
  to: Location | undefined,
  target: string,
): string | undefined => {
  if (valueDependency(target)) {
    return undefined;
  }
  if (to === undefined) {
    return "内側の層から外部処理を参照できません";
  }
  const allowed = from.layer === "domain" ? ["domain"] : ["domain", "application"];
  if (from.module === to.module && allowed.includes(to.layer)) {
    return undefined;
  }
  if (from.layer === "application" && to.layer === "public.ts" && from.module !== to.module) {
    return undefined;
  }
  return "内側の層から外部処理や別モジュールの内部を参照できません";
};
const adapterViolation = (
  from: Location,
  to: Location | undefined,
  target: string,
): string | undefined => {
  if (from.layer === "infrastructure" && to?.layer === "presentation") {
    return "保存実装は通信の入口を参照できません";
  }
  if (from.layer !== "presentation" || to !== undefined || valueDependency(target)) {
    return undefined;
  }
  return webTools.has(target) ? undefined : "通信の入口は具体的な保存やCLIに依存できません";
};
const outerLayerViolation = (from: Location, to: Location | undefined): string | undefined => {
  if (to !== undefined && from.module !== to.module && to.layer !== "public.ts") {
    return "別モジュールの内部を参照できません";
  }
  if (from.layer === "public.ts" && !["domain", "application"].includes(to?.layer ?? "")) {
    return "公開契約へ外部処理の実装を含められません";
  }
  if (from.layer === "presentation" && to?.layer === "infrastructure") {
    return "通信の入口から保存実装を直接呼び出せません";
  }
  return undefined;
};
/** 機能モジュールの外から、具体的な実装を選べるのは bootstrap だけ。 */
const assemblyViolation = (source: string, to: Location | undefined): string | undefined =>
  to?.layer === "infrastructure" && !source.startsWith("bootstrap/")
    ? "具体的な実装を選べるのはbootstrapだけです"
    : undefined;
const commonViolation = (target: string): string | undefined =>
  target.startsWith(commonRoot) || target === "zod"
    ? undefined
    : "画面と共通のsharedは、sharedの中とzodだけを参照できます";
export const dependencyViolation = ({ source, target }: Dependency): string | undefined => {
  if (source.startsWith(commonRoot)) {
    return commonViolation(target);
  }
  if (source.startsWith("shared/") && !valueDependency(target)) {
    return "sharedは機能モジュールや外部処理を参照できません";
  }
  const from = moduleLocation(source);
  if (from === undefined) {
    return assemblyViolation(source, moduleLocation(target));
  }
  if (target.startsWith("bootstrap/") || target === "main.ts") {
    return "機能モジュールは組み立て処理を参照できません";
  }
  const to = moduleLocation(target);
  if (["domain", "application"].includes(from.layer)) {
    return innerLayerViolation(from, to, target);
  }
  return adapterViolation(from, to, target) ?? outerLayerViolation(from, to);
};

/** 機能モジュールの直下に置けるのは、決まった層と public.ts だけ。 */
export const layerViolation = (source: string): string | undefined => {
  const location = moduleLocation(source);
  return location === undefined || layers.has(location.layer)
    ? undefined
    : `モジュールに置けるのは ${[...layers].join("、")} だけです`;
};

/** 値の型の規則（typed-values）を止めるコメント。規則の名前を書かないものは、すべての規則を止めるので同じに扱う。 */
export const suppressionViolation = (text: string): string | undefined => {
  const comments = text.matchAll(
    /(?:\/\/|\/\*)\s*(?:ox|es)lint-disable(?:-next-line|-line)?(?<rules>[^\n]*)/gu,
  );
  for (const { groups } of comments) {
    const [rules = ""] = (groups?.rules ?? "").replace("*/", "").split("--");
    if (rules.trim() === "" || rules.includes("typed-values/")) {
      return "typed-valuesの規則は止められません。型を直してください";
    }
  }
  return undefined;
};

export const cycleViolations = (edges: readonly Dependency[]): string[] => {
  const graph = new Map<string, string[]>();
  for (const edge of edges) {
    const next = graph.get(edge.source) ?? [];
    next.push(edge.target);
    graph.set(edge.source, next);
  }
  const active = new Set<string>();
  const visited = new Set<string>();
  const violations: string[] = [];
  const visit = (node: string): void => {
    if (active.has(node)) {
      violations.push(`循環参照: ${node}`);
      return;
    }
    if (visited.has(node)) {
      return;
    }
    active.add(node);
    for (const next of graph.get(node) ?? []) {
      visit(next);
    }
    active.delete(node);
    visited.add(node);
  };
  for (const node of graph.keys()) {
    visit(node);
  }
  return violations;
};

export const relativeSource = (root: string, filename: string): string =>
  path.relative(root, filename).split(path.sep).join("/");
