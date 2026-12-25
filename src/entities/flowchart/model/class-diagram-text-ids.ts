import type { ClassDiagramNamespace } from "./text-diagram-types";
import type { ClassDiagramClass } from "./types";

/** Mermaid のクラス名として、そのまま書ける名前。 */
const plainNamePattern = /^[\p{L}_][\p{L}\p{N}_]*(?:-[\p{L}\p{N}_]+)*$/u;
const genericNamePattern = /^([^~]+)(~.+~)$/u;
const generatedIdPattern = /^class_/u;
const generatedNamespaceIdPattern = /^namespace_/u;
const importedPrefix = "namespace:";
const reservedNames = new Set([
  "call",
  "callback",
  "class",
  "classDef",
  "click",
  "cssClass",
  "direction",
  "end",
  "href",
  "link",
  "namespace",
  "note",
  "style",
]);

/**
 * Mermaid に書くクラスの名前を、クラスの ID ごとに決める。
 * 画面で作ったクラスは、表示する名前をそのまま使う。使えない名前や重なる名前は、ID と `["名前"]` に分けて書く。
 * ファイルから読んだクラスは、読んだときの名前を使い続ける。
 */
export function toClassTextIds(classes: readonly ClassDiagramClass[]): ReadonlyMap<string, string> {
  const textIds = new Map<string, string>();
  const used = new Set<string>();
  for (const classItem of classes.toSorted(byOrder)) {
    const name = splitGenericName(classItem.name).base;
    const candidate =
      generatedIdPattern.test(classItem.id) && isPlainName(name) && !used.has(name)
        ? name
        : classItem.id;
    const textId = toUnusedName(toPlainName(candidate), used);
    used.add(textId);
    textIds.set(classItem.id, textId);
  }
  return textIds;
}

/**
 * Mermaid に書く枠の名前を、枠の ID ごとに決める。クラスと同じ名前の枠は Mermaid が描けないので、
 * クラスに使っていない名前にし、画面に出す名前は `["名前"]` で書く。
 */
export function toClassNamespaceTextIds(
  namespaces: readonly ClassDiagramNamespace[],
  classTextIds: ReadonlyMap<string, string>,
): ReadonlyMap<string, string> {
  const textIds = new Map<string, string>();
  const used = new Set<string>(classTextIds.values());
  for (const { id, name } of namespaces.toSorted(byOrder)) {
    const isNameUsable = generatedNamespaceIdPattern.test(id) && isPlainName(name);
    const candidate = isNameUsable && !used.has(name) ? name : id.replace(importedPrefix, "");
    const textId = toUnusedName(toPlainName(candidate), used);
    used.add(textId);
    textIds.set(id, textId);
  }
  return textIds;
}

/** ファイルから読んだ枠の ID。クラスの ID と重ならないように、名前の前に付ける。 */
export function toImportedNamespaceId(name: string): string {
  return `${importedPrefix}${name}`;
}

function isPlainName(name: string): boolean {
  return plainNamePattern.test(name) && !reservedNames.has(name);
}

function toPlainName(name: string): string {
  if (isPlainName(name)) return name;
  const plain = name.replaceAll(/[^\p{L}\p{N}_]/gu, "_");
  return isPlainName(plain) ? plain : `_${plain}`;
}

function toUnusedName(name: string, used: ReadonlySet<string>): string {
  let index = 1;
  let unused = name;
  while (used.has(unused)) {
    index += 1;
    unused = `${name}_${index}`;
  }
  return unused;
}

/** `Box~T~` を、名前と型引数に分ける。 */
export function splitGenericName(name: string): {
  readonly base: string;
  readonly generic: string;
} {
  const match = genericNamePattern.exec(name);
  return match === null ? { base: name, generic: "" } : { base: match[1], generic: match[2] };
}

function byOrder(left: { readonly order: number }, right: { readonly order: number }): number {
  return left.order - right.order;
}
