/**
 * zod の呼び出しの連鎖（`z.string().min(1).brand<"X">()` など）を構文だけで判定する。
 */
import type { ESTree } from "@oxlint/plugins";

/** brand がなければ素の string / number になる zod の型。 */
const primitiveRoots = new Set([
  "base64",
  "base64url",
  "bigint",
  "cidrv4",
  "cidrv6",
  "cuid",
  "cuid2",
  "date",
  "datetime",
  "duration",
  "e164",
  "email",
  "emoji",
  "float32",
  "float64",
  "guid",
  "hex",
  "hostname",
  "int",
  "int32",
  "ipv4",
  "ipv6",
  "jwt",
  "ksuid",
  "nanoid",
  "number",
  "string",
  "time",
  "uint32",
  "ulid",
  "url",
  "uuid",
  "uuidv4",
  "uuidv6",
  "uuidv7",
  "xid",
]);
/** 1つ目の引数の schema をそのまま包む zod の関数。 */
const wrappers = new Set(["array", "nullable", "nullish", "optional", "readonly", "set"]);
/** 引数のどれかが素の型なら、全体も素の型を含む zod の関数。 */
const combinators = new Set(["map", "record", "union", "xor"]);

export type ZodVerdict =
  | Readonly<{ kind: "branded"; brand: string | null }>
  | Readonly<{ kind: "other" }>
  | Readonly<{ kind: "primitive"; root: string }>
  | Readonly<{ kind: "reference"; name: string }>;

const other: ZodVerdict = { kind: "other" };

export const isZodNamespace = (node: ESTree.Node): boolean =>
  (node.type === "Identifier" && node.name === "z") ||
  (node.type === "MemberExpression" && isZodNamespace(node.object));

const brandName = (call: ESTree.CallExpression): string | null => {
  const [param] = call.typeArguments?.params ?? [];
  return param?.type === "TSLiteralType" &&
    param.literal.type === "Literal" &&
    typeof param.literal.value === "string"
    ? param.literal.value
    : null;
};

/** 素の型を含むものを優先し、次に参照を返す。 */
const combine = (verdicts: readonly ZodVerdict[]): ZodVerdict =>
  verdicts.find((verdict) => verdict.kind === "primitive") ??
  verdicts.find((verdict) => verdict.kind === "reference") ??
  other;

type Inner = (node: ESTree.Node) => ZodVerdict;

const argumentNodes = (call: ESTree.CallExpression): readonly ESTree.Node[] =>
  call.arguments.flatMap((argument) => {
    if (argument.type === "SpreadElement") {
      return [];
    }
    if (argument.type === "ArrayExpression") {
      return argument.elements.filter(
        (element): element is ESTree.Expression =>
          element !== null && element.type !== "SpreadElement",
      );
    }
    return [argument];
  });

/** `z.<method>(...)` の判定。 */
const zodRoot = (method: string, call: ESTree.CallExpression, inner: Inner): ZodVerdict => {
  if (primitiveRoots.has(method)) {
    return { kind: "primitive", root: `z.${method}()` };
  }
  const args = argumentNodes(call);
  if (wrappers.has(method)) {
    return args[0] === undefined ? other : inner(args[0]);
  }
  if (combinators.has(method)) {
    return combine(args.map(inner));
  }
  if (method === "preprocess" || method === "pipe") {
    const last = args.at(-1);
    return last === undefined ? other : inner(last);
  }
  return other;
};

/** `schema.<method>(...)` の判定。`.pipe(x)` は x の結果、`.or(x)` は両方を見る。 */
const chained = (
  method: string,
  call: ESTree.CallExpression,
  object: ESTree.Node,
  inner: Inner,
): ZodVerdict => {
  const [first] = argumentNodes(call);
  if (method === "pipe" && first !== undefined) {
    return inner(first);
  }
  if (method === "or" && first !== undefined) {
    return combine([inner(object), inner(first)]);
  }
  return inner(object);
};

/** 式が zod の schema なら、brand の有無と元の型を返す。 */
export const zodVerdict = (node: ESTree.Node): ZodVerdict => {
  if (node.type === "Identifier") {
    return { kind: "reference", name: node.name };
  }
  if (node.type !== "CallExpression") {
    return other;
  }
  const { callee } = node;
  if (callee.type !== "MemberExpression" || callee.property.type !== "Identifier") {
    return other;
  }
  const method = callee.property.name;
  if (method === "brand") {
    return { brand: brandName(node), kind: "branded" };
  }
  if (isZodNamespace(callee.object)) {
    return zodRoot(method, node, zodVerdict);
  }
  return callee.object.type === "Super" ? other : chained(method, node, callee.object, zodVerdict);
};

/** `z.infer<typeof S>`・`z.output<typeof S>`・`z.input<typeof S>` の S。 */
export const inferredSchema = (type: ESTree.TSType): string | null => {
  if (
    type.type !== "TSTypeReference" ||
    type.typeName.type !== "TSQualifiedName" ||
    type.typeName.left.type !== "Identifier" ||
    type.typeName.left.name !== "z" ||
    !["infer", "input", "output"].includes(type.typeName.right.name)
  ) {
    return null;
  }
  const [query] = type.typeArguments?.params ?? [];
  return query?.type === "TSTypeQuery" && query.exprName.type === "Identifier"
    ? query.exprName.name
    : null;
};
