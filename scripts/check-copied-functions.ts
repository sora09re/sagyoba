/**
 * 製品のコードに、名前も引数も中身も同じ関数を置かない。
 * 写しがあると、片方だけ直し忘れる。
 */
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import ts from "typescript";

const roots = ["src", "server", "shared"];
const skipDirectories = new Set(["node_modules", "dist", "dist-cli", "dist-embed"]);
const printer = ts.createPrinter({ removeComments: true });

type CopiedFunction = {
  readonly body: string;
  readonly line: number;
  readonly name: string;
};

const files = (directory: string): string[] =>
  readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const filename = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      return skipDirectories.has(entry.name) ? [] : files(filename);
    }
    if (isTestFile(filename)) {
      return [];
    }
    return filename.endsWith(".ts") || filename.endsWith(".tsx") ? [filename] : [];
  });

export const copiedFunctionViolations = (root: string): string[] => {
  const placesByFunction = new Map<string, { name: string; places: string[] }>();
  for (const relativeRoot of roots) {
    const directory = path.join(root, relativeRoot);
    let filenames: string[] = [];
    try {
      filenames = files(directory);
    } catch {
      continue;
    }
    for (const filename of filenames) {
      const relative = path.relative(root, filename).split(path.sep).join("/");
      for (const copied of readTopLevelFunctions(relative, readFileSync(filename, "utf8"))) {
        const key = `${copied.name}${copied.body}`;
        const found = placesByFunction.get(key) ?? { name: copied.name, places: [] };
        found.places.push(`${relative}:${copied.line}`);
        placesByFunction.set(key, found);
      }
    }
  }
  return [...placesByFunction.values()]
    .filter(({ places }) => places.length > 1)
    .map(
      ({ name, places }) =>
        `${name} が ${places.join(" と ")} にあります。1つだけ残して export し、ほかは import してください。`,
    );
};

function readTopLevelFunctions(filename: string, text: string): readonly CopiedFunction[] {
  const file = ts.createSourceFile(filename, text, ts.ScriptTarget.Latest, true);
  return file.statements.flatMap((statement) =>
    topLevelFunctions(statement).flatMap(({ definition, name }) => {
      if (name === undefined || definition.body === undefined || isEmptyBody(definition.body)) {
        return [];
      }
      const print = (node: ts.Node) => printer.printNode(ts.EmitHint.Unspecified, node, file);
      return [
        {
          body: `(${definition.parameters.map((parameter) => print(parameter)).join(", ")}) ${print(definition.body)}`,
          line: file.getLineAndCharacterOfPosition(statement.getStart(file)).line + 1,
          name: name.getText(file),
        },
      ];
    }),
  );
}

function topLevelFunctions(statement: ts.Statement): readonly {
  readonly definition: ts.ArrowFunction | ts.FunctionDeclaration | ts.FunctionExpression;
  readonly name: ts.Node | undefined;
}[] {
  if (ts.isFunctionDeclaration(statement)) {
    return [{ definition: statement, name: statement.name }];
  }
  if (!ts.isVariableStatement(statement)) {
    return [];
  }
  return statement.declarationList.declarations.flatMap(({ initializer, name }) =>
    initializer !== undefined &&
    (ts.isArrowFunction(initializer) || ts.isFunctionExpression(initializer))
      ? [{ definition: initializer, name }]
      : [],
  );
}

function isEmptyBody(body: ts.ConciseBody): boolean {
  return ts.isBlock(body) && body.statements.length === 0;
}

function isTestFile(filename: string): boolean {
  return (
    filename.endsWith(".test.ts") ||
    filename.endsWith(".test.tsx") ||
    filename.endsWith("-browser.tsx") ||
    filename.endsWith("-browser.ts") ||
    filename.endsWith("-driver.ts") ||
    filename.endsWith("-driver.tsx") ||
    filename.endsWith("-arbitrary.ts")
  );
}

const isDirectRun =
  process.argv[1] !== undefined && path.resolve(process.argv[1]) === import.meta.filename;

if (isDirectRun) {
  const violations = copiedFunctionViolations(path.resolve(import.meta.dirname, ".."));
  if (violations.length > 0) {
    console.error(violations.join("\n"));
    process.exit(1);
  }
}
