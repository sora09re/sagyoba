/**
 * 1つの型（`z.object(...)`・型リテラル・interface）が持つ欄を、構文だけで平らに並べる。
 *
 * - 入れ子の object（その場で書いたものと、同じファイルの `const`・`type` を指すもの）の欄も、
 *   `a.b` の形の名前で含める。配列の要素とユニオンの各ケースの中は開かない。
 * - 欄ごとに、状態（2値以上の enum・リテラルのユニオン・判別共用体）か、boolean か、
 *   null や undefined になりうるかを決める。
 * - 別のファイルから import した名前は解決しない（型情報を使わないため）。
 */
import type { ESTree } from "@oxlint/plugins";

import { keyName } from "../syntax.ts";
import { isZodNamespace } from "../zod-schemas.ts";
import type { FileIndex } from "./file-index.ts";

type FieldKind =
  /** `z.null()`・`z.undefined()` のように、常に値がない欄。 */
  | Readonly<{ kind: "absent" }>
  | Readonly<{ kind: "boolean" }>
  | Readonly<{ kind: "other" }>
  | Readonly<{ kind: "state"; values: number }>;

export type Field = Readonly<{
  kind: FieldKind;
  /** 入れ子の欄は `generation.status` のように親の名前を付ける。 */
  name: string;
  node: ESTree.Node;
  optional: boolean;
}>;

/** 欄の値を読んだ結果。object なら欄の一覧を持つ。 */
type Reading = Readonly<{
  fields: readonly Field[] | null;
  kind: FieldKind;
  optional: boolean;
}>;

/** 相互に呼び合う読み手。定義の順に依らず呼べるよう、文脈で渡す。 */
type Readers = Readonly<{
  object: (object: ESTree.ObjectExpression, context: Context) => readonly Field[];
  signatures: (members: readonly ESTree.TSSignature[], context: Context) => readonly Field[];
  type: (type: ESTree.TSType, context: Context) => Reading;
  zod: (node: ESTree.Node, context: Context) => Reading;
}>;

type Context = Readonly<{
  index: FileIndex;
  /** その場で書いた入れ子の object の節。これらは単独の型として報告しない。 */
  nested: Set<ESTree.Node>;
  read: Readers;
  /** 解決中の名前。循環を止める。 */
  visiting: Set<string>;
}>;

const other: FieldKind = { kind: "other" };
const booleanKind: FieldKind = { kind: "boolean" };
const absentKind: FieldKind = { kind: "absent" };
const plain = (kind: FieldKind): Reading => ({
  fields: null,
  kind,
  optional: false,
});
const objectReading = (fields: readonly Field[]): Reading => ({
  fields,
  kind: other,
  optional: false,
});
const stateOf = (values: number): FieldKind => (values >= 2 ? { kind: "state", values } : other);

/** null や undefined になりうる。常に値がない欄は「なりうる」に数えない。 */
const withOptional = (reading: Reading): Reading => ({
  ...reading,
  optional: reading.kind.kind !== "absent",
});

/** 入れ子の記録を外へ漏らさない文脈。ユニオンの各ケースと、名前の先を読むときに使う。 */
const detached = (context: Context): Context => ({
  ...context,
  nested: new Set(),
});

/** 名前の先を読む。名前で指した型は単独の型でもあるので、入れ子として記録しない。 */
const withVisit = (name: string, context: Context, run: (inner: Context) => Reading): Reading => {
  if (context.visiting.has(name)) {
    return plain(other);
  }
  context.visiting.add(name);
  const reading = run(detached(context));
  context.visiting.delete(name);
  return reading;
};

const isObjectish = (reading: Reading): boolean =>
  reading.fields !== null || reading.kind.kind === "state";

// ---- 欄の一覧 ----

/** 欄とその入れ子の欄。 */
const expand = (name: string, node: ESTree.Node, reading: Reading): readonly Field[] => {
  const own: Field = {
    kind: reading.kind,
    name,
    node,
    optional: reading.optional,
  };
  const inner = (reading.fields ?? []).map((field) => ({
    ...field,
    name: `${name}.${field.name}`,
    // 親がなくてもよいなら、子もなくなりうる。
    optional: field.optional || reading.optional,
  }));
  return [own, ...inner];
};

/** 後から書いた同じ名前の欄（とその入れ子）で、前の欄を置き換える。 */
const overriding = (fields: readonly Field[], added: readonly Field[]): readonly Field[] => {
  const names = new Set(
    added.filter((field) => !field.name.includes(".")).map((field) => field.name),
  );
  const kept = fields.filter((field) => {
    const [top = field.name] = field.name.split(".");
    return !names.has(top);
  });
  return [...kept, ...added];
};

/** `...base` と `...Schema.shape` の欄。 */
const spreadFields = (argument: ESTree.Node, context: Context): readonly Field[] => {
  if (argument.type === "Identifier") {
    const value = context.index.values.get(argument.name);
    if (value?.type !== "ObjectExpression") {
      return [];
    }
    const reading = withVisit(argument.name, context, (inner) =>
      objectReading(context.read.object(value, inner)),
    );
    return reading.fields ?? [];
  }
  if (
    argument.type === "MemberExpression" &&
    argument.property.type === "Identifier" &&
    argument.property.name === "shape"
  ) {
    return context.read.zod(argument.object, context).fields ?? [];
  }
  return [];
};

const fieldsOfObject: Readers["object"] = (object, context) => {
  let fields: readonly Field[] = [];
  for (const property of object.properties) {
    if (property.type === "SpreadElement") {
      fields = overriding(fields, spreadFields(property.argument, context));
      continue;
    }
    const name = keyName(property.key);
    if (name !== null) {
      const reading = context.read.zod(property.value, context);
      fields = overriding(fields, expand(name, property, reading));
    }
  }
  return fields;
};

const fieldsOfSignatures: Readers["signatures"] = (members, context) => {
  const fields: Field[] = [];
  for (const member of members) {
    const name = member.type === "TSPropertySignature" ? keyName(member.key) : null;
    const annotation =
      member.type === "TSPropertySignature" ? member.typeAnnotation?.typeAnnotation : undefined;
    if (name === null || annotation === undefined) {
      continue;
    }
    const reading = context.read.type(annotation, context);
    const optional = member.type === "TSPropertySignature" && member.optional;
    fields.push(...expand(name, member, optional ? withOptional(reading) : reading));
  }
  return fields;
};

// ---- zod ----

const objectMethods = new Set(["looseObject", "object", "strictObject"]);
const optionalMethods = new Set(["nullable", "nullish", "optional"]);
const absentMethods = new Set(["never", "null", "undefined", "void"]);
/** 中身の種類を変えない連鎖のメソッド。 */
const transparentMethods = new Set([
  "brand",
  "catch",
  "check",
  "default",
  "describe",
  "length",
  "max",
  "meta",
  "min",
  "nonempty",
  "prefault",
  "readonly",
  "refine",
  "superRefine",
  "transform",
  "trim",
]);

/** `x.method(...)` の method と x。 */
export const methodCall = (
  node: ESTree.Node,
): Readonly<{ method: string; object: ESTree.Node }> | null => {
  if (
    node.type !== "CallExpression" ||
    node.callee.type !== "MemberExpression" ||
    node.callee.property.type !== "Identifier"
  ) {
    return null;
  }
  return { method: node.callee.property.name, object: node.callee.object };
};

const nthArgument = (node: ESTree.Node, at: number): ESTree.Node | null => {
  if (node.type !== "CallExpression") {
    return null;
  }
  const argument = node.arguments[at];
  return argument === undefined || argument.type === "SpreadElement" ? null : argument;
};

const arrayElements = (node: ESTree.Node | null): readonly ESTree.Node[] => {
  if (node?.type !== "ArrayExpression") {
    return [];
  }
  return node.elements.filter(
    (element): element is ESTree.Expression => element !== null && element.type !== "SpreadElement",
  );
};

/** `z.object` などの呼び出しなら、その欄を書いた object の式。 */
const zodObjectArgument = (node: ESTree.Node, index: FileIndex): ESTree.ObjectExpression | null => {
  const call = methodCall(node);
  if (call === null || !objectMethods.has(call.method) || !isZodNamespace(call.object)) {
    return null;
  }
  const argument = nthArgument(node, 0);
  const value = argument?.type === "Identifier" ? index.values.get(argument.name) : argument;
  return value?.type === "ObjectExpression" ? value : null;
};

const booleanLiteral = (node: ESTree.Node | null): boolean =>
  node?.type === "Literal" && typeof node.value === "boolean";

/** すべてが1つの値の `z.literal(x)` なら、その数。 */
const literalUnionSize = (members: readonly ESTree.Node[]): number | null => {
  const literals = members.filter(
    (member) =>
      methodCall(member)?.method === "literal" &&
      nthArgument(member, 0)?.type !== "ArrayExpression",
  );
  return literals.length === members.length ? members.length : null;
};

/** `z.union([...])`：リテラルだけなら値の数、object だけならケースの数。 */
const zodUnion = (members: readonly ESTree.Node[], context: Context) => {
  const literals = literalUnionSize(members);
  if (literals !== null) {
    return plain(stateOf(literals));
  }
  const objects = members.every((member) =>
    isObjectish(context.read.zod(member, detached(context))),
  );
  return plain(objects ? stateOf(members.length) : other);
};

/** 値の種類を決める `z.<method>(...)`。 */
const zodValueKind = (method: string, node: ESTree.Node): FieldKind | null => {
  const argument = nthArgument(node, 0);
  if (method === "boolean") {
    return booleanKind;
  }
  if (absentMethods.has(method)) {
    return absentKind;
  }
  if (method === "enum") {
    return stateOf(arrayElements(argument).length);
  }
  if (method === "literal") {
    return booleanLiteral(argument) ? booleanKind : stateOf(arrayElements(argument).length);
  }
  if (method === "discriminatedUnion") {
    return stateOf(arrayElements(nthArgument(node, 1)).length);
  }
  return null;
};

/** `z.<method>(...)` を読む。 */
const zodRoot = (method: string, node: ESTree.Node, context: Context): Reading => {
  const argument = nthArgument(node, 0);
  if (optionalMethods.has(method) && argument !== null) {
    return withOptional(context.read.zod(argument, context));
  }
  const kind = zodValueKind(method, node);
  if (kind !== null) {
    return plain(kind);
  }
  if (method === "union" || method === "xor") {
    return zodUnion(arrayElements(argument), context);
  }
  return plain(other);
};

/** `X.extend({...})`：X の欄を後の欄で置き換える。 */
const zodExtend = (object: ESTree.Node, node: ESTree.Node, context: Context): Reading => {
  // その場で書いた `X.extend({...})` は、外側の型の欄として数える。
  context.nested.add(node);
  const base = context.read.zod(object, context);
  const argument = nthArgument(node, 0);
  const extra = argument?.type === "ObjectExpression" ? context.read.object(argument, context) : [];
  return objectReading(overriding(base.fields ?? [], extra));
};

/** `schema.<method>(...)` を読む。 */
const chained = (
  method: string,
  object: ESTree.Node,
  node: ESTree.Node,
  context: Context,
): Reading => {
  if (optionalMethods.has(method)) {
    return withOptional(context.read.zod(object, context));
  }
  if (transparentMethods.has(method)) {
    return context.read.zod(object, context);
  }
  if (method === "extend" || method === "safeExtend") {
    return zodExtend(object, node, context);
  }
  if (method === "or") {
    const argument = nthArgument(node, 0);
    const members = argument === null ? [object] : [object, argument];
    return plain(stateOf(literalUnionSize(members) ?? 0));
  }
  return plain(other);
};

const readZod: Readers["zod"] = (node, context) => {
  if (node.type === "Identifier") {
    const value = context.index.values.get(node.name);
    return value === undefined
      ? plain(other)
      : withVisit(node.name, context, (inner) => readZod(value, inner));
  }
  const object = zodObjectArgument(node, context.index);
  if (object !== null) {
    context.nested.add(node);
    return objectReading(context.read.object(object, context));
  }
  const call = methodCall(node);
  if (call === null) {
    return plain(other);
  }
  return isZodNamespace(call.object)
    ? zodRoot(call.method, node, context)
    : chained(call.method, call.object, node, context);
};

// ---- TypeScript の型 ----

const isNullishType = (type: ESTree.TSType): boolean =>
  type.type === "TSNullKeyword" || type.type === "TSUndefinedKeyword";

const isLiteralType = (type: ESTree.TSType): boolean =>
  type.type === "TSLiteralType" &&
  type.literal.type === "Literal" &&
  (typeof type.literal.value === "string" || typeof type.literal.value === "number");

const isBooleanType = (type: ESTree.TSType): boolean =>
  type.type === "TSBooleanKeyword" ||
  (type.type === "TSLiteralType" && booleanLiteral(type.literal));

/** `z.infer<typeof S>`・`z.output<typeof S>` の S。 */
const zodInferred = (type: ESTree.TSTypeReference): string | null => {
  if (
    type.typeName.type !== "TSQualifiedName" ||
    type.typeName.left.type !== "Identifier" ||
    type.typeName.left.name !== "z"
  ) {
    return null;
  }
  const [query] = type.typeArguments?.params ?? [];
  return query?.type === "TSTypeQuery" && query.exprName.type === "Identifier"
    ? query.exprName.name
    : null;
};

const wrapperTypes = new Set(["NonNullable", "Readonly"]);

const readReference = (type: ESTree.TSTypeReference, context: Context): Reading => {
  const schema = zodInferred(type);
  if (schema !== null) {
    const value = context.index.values.get(schema);
    return value === undefined
      ? plain(other)
      : withVisit(schema, context, (inner) => context.read.zod(value, inner));
  }
  if (type.typeName.type !== "Identifier") {
    return plain(other);
  }
  const { name } = type.typeName;
  const [param] = type.typeArguments?.params ?? [];
  if (wrapperTypes.has(name) && param !== undefined) {
    return context.read.type(param, context);
  }
  const target = context.index.types.get(name);
  if (target === undefined) {
    return plain(other);
  }
  return withVisit(name, context, (inner) =>
    target.type === "TSInterfaceBody"
      ? objectReading(context.read.signatures(target.body, inner))
      : context.read.type(target, inner),
  );
};

const unionKind = (rest: readonly ESTree.TSType[], context: Context): FieldKind => {
  if (rest.every(isBooleanType)) {
    return booleanKind;
  }
  if (rest.every(isLiteralType)) {
    return stateOf(rest.length);
  }
  const objects = rest.every((member) => isObjectish(context.read.type(member, detached(context))));
  return objects ? stateOf(rest.length) : other;
};

const readUnion = (type: ESTree.TSUnionType, context: Context): Reading => {
  const rest = type.types.filter((member) => !isNullishType(member));
  const optional = rest.length < type.types.length;
  const [single] = rest;
  const reading =
    rest.length === 1 && single !== undefined
      ? context.read.type(single, context)
      : plain(unionKind(rest, context));
  return optional ? withOptional(reading) : reading;
};

const readType: Readers["type"] = (type, context) => {
  if (type.type === "TSParenthesizedType") {
    return readType(type.typeAnnotation, context);
  }
  if (type.type === "TSTypeLiteral") {
    context.nested.add(type);
    return objectReading(context.read.signatures(type.members, context));
  }
  if (type.type === "TSUnionType") {
    return readUnion(type, context);
  }
  if (isBooleanType(type)) {
    return plain(booleanKind);
  }
  if (isNullishType(type) || type.type === "TSNeverKeyword") {
    return plain(absentKind);
  }
  return type.type === "TSTypeReference" ? readReference(type, context) : plain(other);
};

const readers: Readers = {
  object: fieldsOfObject,
  signatures: fieldsOfSignatures,
  type: readType,
  zod: readZod,
};

// ---- 型を集める ----

export type Shape = Readonly<{ fields: readonly Field[]; node: ESTree.Node }>;

/** 型の候補になる節。`Program:exit` でまとめて読む。 */
export type Candidate = ESTree.CallExpression | ESTree.TSInterfaceBody | ESTree.TSTypeLiteral;

/** `z.object(...)`・`X.extend(...)` の呼び出しか。 */
export const isZodObjectCall = (node: ESTree.CallExpression, index: FileIndex): boolean => {
  const method = methodCall(node)?.method;
  return zodObjectArgument(node, index) !== null || method === "extend" || method === "safeExtend";
};

const fieldsOfCandidate = (candidate: Candidate, context: Context): readonly Field[] => {
  if (candidate.type === "TSInterfaceBody") {
    return fieldsOfSignatures(candidate.body, context);
  }
  if (candidate.type === "TSTypeLiteral") {
    return fieldsOfSignatures(candidate.members, context);
  }
  return readZod(candidate, context).fields ?? [];
};

/**
 * 候補を欄の一覧にする。その場で書いた入れ子の object は外側の型の欄として数えるので、
 * 単独の型としては返さない。名前で指した object は単独の型としても返す。
 */
export const shapesOf = (candidates: readonly Candidate[], index: FileIndex): readonly Shape[] => {
  const inner = new Set<ESTree.Node>();
  const shapes = candidates.map((node) => {
    const nested = new Set<ESTree.Node>();
    const fields = fieldsOfCandidate(node, {
      index,
      nested,
      read: readers,
      visiting: new Set(),
    });
    for (const item of nested) {
      if (item !== node) {
        inner.add(item);
      }
    }
    return { fields, node };
  });
  return shapes.filter((shape) => !inner.has(shape.node));
};
