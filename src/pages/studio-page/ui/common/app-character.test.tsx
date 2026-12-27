import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vite-plus/test";
import { AppCharacter } from "./app-character";

const shapeAttributes = new Set([
  "d",
  "fill",
  "height",
  "rx",
  "stroke",
  "stroke-width",
  "width",
  "x",
  "y",
]);

/** 四角と線の、形と色の属性だけを、書いた順によらず読む。 */
const readShapes = (svg: string): Record<string, string>[] =>
  [...svg.matchAll(/<(?:rect|path)\b[^>]*>/gu)].map(([element]) =>
    Object.fromEntries(
      [...element.matchAll(/(?<name>[\w-]+)="(?<value>[^"]*)"/gu)]
        .map(({ groups }) => [groups?.name ?? "", groups?.value ?? ""] as const)
        .filter(([name, value]) => shapeAttributes.has(name) && value !== "none")
        .toSorted(([left], [right]) => left.localeCompare(right)),
    ),
  );

it("キャラクターの形が public/favicon.svg と同じ", () => {
  const favicon = readShapes(readFileSync("public/favicon.svg", "utf-8"));

  expect(favicon).toHaveLength(3);
  expect(readShapes(renderToStaticMarkup(<AppCharacter size={64} />))).toStrictEqual(favicon);
});
