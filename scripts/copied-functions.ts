import ts from "typescript";

export type SourceText = { readonly path: string; readonly text: string };

type NamedFunction = { readonly body: string; readonly line: number; readonly name: string };

const printer = ts.createPrinter({ removeComments: true });

/**
 * ファイルの一番外側にある、名前も引数も中身も同じ関数を探し、直し方を添えて返す。
 * 名前まで比べるのは、たまたま同じ式になっただけの、意味の違う関数をまとめさせないため。
 */
export function findCopiedFunctions(sources: readonly SourceText[]): readonly string[] {
  const placesByFunction = new Map<string, { name: string; places: string[] }>();
  for (const source of sources) {
    for (const { body, line, name } of readFunctions(source)) {
      const key = `${name}${body}`;
      const found = placesByFunction.get(key) ?? { name, places: [] };
      found.places.push(`${source.path}:${line}`);
      placesByFunction.set(key, found);
    }
  }
  return [...placesByFunction.values()]
    .filter(({ places }) => places.length > 1)
    .map(
      ({ name, places }) =>
        `${name} が ${places.join(" と ")} にあります。1つだけ残して export し、ほかは import してください。`,
    );
}

function readFunctions({ path, text }: SourceText): readonly NamedFunction[] {
  const file = ts.createSourceFile(path, text, ts.ScriptTarget.Latest, true);
  return file.statements.flatMap((statement) =>
    toCandidates(statement).flatMap(({ definition, name }) => {
      const { body } = definition;
      if (name === undefined || body === undefined || isEmpty(body)) return [];
      const print = (node: ts.Node) => printer.printNode(ts.EmitHint.Unspecified, node, file);
      return {
        body: `(${definition.parameters.map((parameter) => print(parameter)).join(", ")}) ${print(body)}`,
        line: file.getLineAndCharacterOfPosition(statement.getStart(file)).line + 1,
        name: name.getText(file),
      };
    }),
  );
}

function toCandidates(statement: ts.Statement): readonly {
  readonly definition: ts.ArrowFunction | ts.FunctionDeclaration | ts.FunctionExpression;
  readonly name: ts.Node | undefined;
}[] {
  if (ts.isFunctionDeclaration(statement)) return [{ definition: statement, name: statement.name }];
  if (!ts.isVariableStatement(statement)) return [];
  return statement.declarationList.declarations.flatMap(({ initializer, name }) =>
    initializer !== undefined &&
    (ts.isArrowFunction(initializer) || ts.isFunctionExpression(initializer))
      ? { definition: initializer, name }
      : [],
  );
}

function isEmpty(body: ts.ConciseBody): boolean {
  return ts.isBlock(body) && body.statements.length === 0;
}
