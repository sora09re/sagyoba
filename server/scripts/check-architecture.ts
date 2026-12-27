import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import ts from "typescript";
import {
  cycleViolations,
  dependencyViolation,
  layerViolation,
  relativeSource,
  suppressionViolation,
} from "./architecture-rules.ts";
import type { Dependency } from "./architecture-rules.ts";

const root = path.resolve(process.argv[2] ?? path.resolve(import.meta.dirname, "../src"));
const files = (directory: string): string[] =>
  readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const filename = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      return files(filename);
    }
    return filename.endsWith(".ts") && !filename.endsWith(".test.ts") ? [filename] : [];
  });
/** 画面とサーバーの両方が使う、リポジトリの一番上の shared。 */
const commonDirectory = path.resolve(root, "../../shared");
const configuration = ts.readConfigFile(path.resolve(root, "../tsconfig.json"), (filename) =>
  ts.sys.readFile(filename),
);
if (configuration.error !== undefined) {
  throw new Error("tsconfigを読み取れません");
}
const { options } = ts.parseJsonConfigFileContent(configuration.config, ts.sys, path.dirname(root));
const edges: Dependency[] = [];
const violations: string[] = [];
const inspectReference = (filename: string, specifier: string): void => {
  const resolved = ts.resolveModuleName(specifier, filename, options, ts.sys).resolvedModule;
  const target =
    resolved !== undefined && resolved.isExternalLibraryImport !== true
      ? relativeSource(root, resolved.resolvedFileName)
      : specifier;
  const edge = { source: relativeSource(root, filename), target };
  if (target.endsWith(".test.ts")) {
    violations.push(`${edge.source}: 実装からテストを参照できません ${target}`);
  }
  const violation = dependencyViolation(edge);
  if (violation !== undefined) {
    violations.push(`${edge.source} -> ${target}: ${violation}`);
  }
  if (resolved !== undefined && resolved.isExternalLibraryImport !== true) {
    edges.push(edge);
  }
  if (resolved === undefined && specifier.startsWith(".")) {
    violations.push(`${edge.source}: 未解決の参照 ${specifier}`);
  }
};
const inspectFile = (filename: string): void => {
  const text = readFileSync(filename, "utf-8");
  const source = ts.createSourceFile(filename, text, ts.ScriptTarget.Latest, true);
  const name = relativeSource(root, filename);
  for (const violation of [layerViolation(name), suppressionViolation(text)]) {
    if (violation !== undefined) {
      violations.push(`${name}: ${violation}`);
    }
  }
  const visit = (node: ts.Node): void => {
    if (
      (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) &&
      node.moduleSpecifier !== undefined &&
      ts.isStringLiteral(node.moduleSpecifier)
    ) {
      inspectReference(filename, node.moduleSpecifier.text);
    }
    if (
      ts.isCallExpression(node) &&
      (node.expression.kind === ts.SyntaxKind.ImportKeyword ||
        node.expression.getText(source) === "require")
    ) {
      const [argument] = node.arguments;
      if (argument !== undefined && ts.isStringLiteral(argument)) {
        inspectReference(filename, argument.text);
      } else {
        violations.push(`${relativeSource(root, filename)}: 動的な参照先は検証できません`);
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
};
for (const filename of [...files(root), ...files(commonDirectory)]) {
  inspectFile(filename);
}
// 画面と共通の shared の中には、型だけの循環がある。循環は、サーバーの中だけを調べる。
const serverEdges = edges.filter(({ source }) => !source.startsWith("../"));
violations.push(...cycleViolations(serverEdges));
if (violations.length > 0) {
  console.error(violations.join("\n"));
  process.exitCode = 1;
} else {
  console.log(`依存の検査が通りました: ${edges.length}件の内部参照`);
}
