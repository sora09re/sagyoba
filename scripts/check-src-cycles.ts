import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import ts from "typescript";

type Edge = Readonly<{ source: string; target: string }>;

const uiPackages = new Set(["react", "react-dom", "@xyflow/react", "lucide-react"]);
const uiPackagePrefixes = ["@mantine/", "@codemirror/", "react/", "react-dom/"];

const isPureEntityPath = (relativePath: string): boolean =>
  /^src\/entities\/[^/]+\/(?:model|@x)\//u.test(relativePath);

const isEntityUiPath = (relativePath: string): boolean =>
  /^src\/entities\/[^/]+\/ui\//u.test(relativePath);

const isTestFile = (relativePath: string): boolean =>
  /\.test\.tsx?$|-browser\.tsx$/u.test(relativePath);

const isIgnoredSpecifier = (specifier: string): boolean =>
  specifier.endsWith(".css") || specifier.includes("?inline") || specifier.endsWith(".json");

const isUiPackage = (specifier: string): boolean =>
  uiPackages.has(specifier) || uiPackagePrefixes.some((prefix) => specifier.startsWith(prefix));

const normalizePath = (root: string, filename: string): string =>
  path.relative(root, filename).split(path.sep).join("/");

const collectSourceFiles = (directory: string): string[] => {
  if (!existsSync(directory)) return [];
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const filename = path.join(directory, entry.name);
    if (entry.isDirectory()) return collectSourceFiles(filename);
    return /\.tsx?$/u.test(entry.name) ? [filename] : [];
  });
};

const loadCompilerOptions = (root: string): ts.CompilerOptions => {
  const configPath = path.join(root, "tsconfig.app.json");
  if (!existsSync(configPath)) {
    return {
      allowImportingTsExtensions: true,
      jsx: ts.JsxEmit.ReactJSX,
      module: ts.ModuleKind.ESNext,
      moduleResolution: ts.ModuleResolutionKind.Bundler,
    };
  }
  const read = ts.readConfigFile(configPath, (filename) => ts.sys.readFile(filename));
  if (read.error !== undefined) {
    throw new Error("tsconfig.app.json を読み取れません");
  }
  return ts.parseJsonConfigFileContent(read.config, ts.sys, root).options;
};

const collectSpecifiers = (filename: string): string[] => {
  const text = readFileSync(filename, "utf8");
  const source = ts.createSourceFile(filename, text, ts.ScriptTarget.Latest, true);
  const specifiers: string[] = [];
  const visit = (node: ts.Node): void => {
    if (
      (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) &&
      node.moduleSpecifier !== undefined &&
      ts.isStringLiteral(node.moduleSpecifier)
    ) {
      specifiers.push(node.moduleSpecifier.text);
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  return specifiers;
};

const findCycleViolations = (nodes: readonly string[], edges: readonly Edge[]): string[] => {
  const graph = new Map<string, string[]>();
  for (const node of nodes) graph.set(node, []);
  for (const edge of edges) graph.get(edge.source)?.push(edge.target);

  const state = new Map<string, "active" | "done">();
  const stack: string[] = [];
  const reported = new Set<string>();
  const violations: string[] = [];

  const visit = (node: string): void => {
    state.set(node, "active");
    stack.push(node);
    for (const next of graph.get(node) ?? []) {
      const nextState = state.get(next);
      if (nextState === "active") {
        const cycle = [...stack.slice(stack.indexOf(next)), next];
        const signature = [...new Set(cycle)].toSorted().join("|");
        if (!reported.has(signature)) {
          reported.add(signature);
          violations.push(`循環依存があります: ${cycle.join(" -> ")}`);
        }
      } else if (nextState === undefined) {
        visit(next);
      }
    }
    stack.pop();
    state.set(node, "done");
  };

  for (const node of nodes) {
    if (state.get(node) === undefined) visit(node);
  }
  return violations;
};

const targetViolation = (sourcePath: string, targetPath: string): string | undefined => {
  if (isPureEntityPath(sourcePath) && isEntityUiPath(targetPath)) {
    return `${sourcePath}: entities の model/@x から ui (${targetPath}) を参照できません。`;
  }
  if (isTestFile(targetPath)) {
    return `${sourcePath}: 実装からテスト ${targetPath} を参照できません。`;
  }
  return undefined;
};

const inspectSpecifier = (
  root: string,
  filename: string,
  sourcePath: string,
  specifier: string,
  options: ts.CompilerOptions,
  edges: Edge[],
  violations: string[],
): void => {
  if (isIgnoredSpecifier(specifier)) return;
  if (isPureEntityPath(sourcePath) && isUiPackage(specifier)) {
    violations.push(
      `${sourcePath}: entities の model/@x から UI パッケージ ${specifier} を参照できません。`,
    );
    return;
  }
  const resolved = ts.resolveModuleName(specifier, filename, options, ts.sys).resolvedModule;
  if (resolved === undefined || resolved.isExternalLibraryImport === true) return;
  const targetPath = normalizePath(root, resolved.resolvedFileName);
  const violation = targetViolation(sourcePath, targetPath);
  if (violation !== undefined) {
    violations.push(violation);
    return;
  }
  if (targetPath.startsWith("src/")) {
    edges.push({ source: sourcePath, target: targetPath });
  }
};

export const srcCycleViolations = (root: string): string[] => {
  const options = loadCompilerOptions(root);
  const prodFiles = collectSourceFiles(path.join(root, "src")).filter(
    (filename) => !isTestFile(normalizePath(root, filename)),
  );
  const nodes = prodFiles.map((filename) => normalizePath(root, filename));
  const edges: Edge[] = [];
  const violations: string[] = [];

  for (const filename of prodFiles) {
    const sourcePath = normalizePath(root, filename);
    for (const specifier of collectSpecifiers(filename)) {
      inspectSpecifier(root, filename, sourcePath, specifier, options, edges, violations);
    }
  }

  return [...violations, ...findCycleViolations(nodes, edges)];
};

const isDirectRun =
  process.argv[1] !== undefined && path.resolve(process.argv[1]) === import.meta.filename;

if (isDirectRun) {
  const violations = srcCycleViolations(path.resolve(import.meta.dirname, ".."));
  if (violations.length > 0) {
    console.error(violations.join("\n"));
    process.exit(1);
  }
}
