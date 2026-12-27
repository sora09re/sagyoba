import { globSync, readFileSync } from "node:fs";
import path from "node:path";
import { AtRule, parse, type Rule } from "postcss";

const src = path.resolve(import.meta.dirname, "../../..");

/** src の中のファイルを、書いてあるとおりに読む。テストで使う。 */
export function readSource(file: string): string {
  return readFileSync(path.join(src, file), "utf-8");
}

export function findSources(pattern: string): readonly string[] {
  return globSync(pattern, { cwd: src });
}

function readRules(file: string): readonly Rule[] {
  const rules: Rule[] = [];
  for (const found of findSources(`**/${file}`)) {
    parse(readSource(found)).walkRules((rule) => {
      rules.push(rule);
    });
  }
  return rules;
}

export function readDeclaration(
  file: string,
  selector: string,
  property: string,
): string | undefined {
  return readRules(file)
    .filter((rule) => rule.selector === selector)
    .flatMap((rule) => rule.nodes)
    .find((node) => node.type === "decl" && node.prop === property)
    ?.toString()
    .slice(`${property}: `.length);
}

export function readMaxWidthQueries(file: string, selector: string): readonly string[] {
  return readRules(file)
    .filter((rule) => rule.selectors.includes(selector))
    .flatMap(({ parent }) => (parent instanceof AtRule ? parent.params : []))
    .filter((query) => query.startsWith("(max-width"));
}
