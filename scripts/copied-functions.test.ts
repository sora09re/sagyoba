import { globSync, readFileSync } from "node:fs";
import path from "node:path";
import { expect, test } from "vite-plus/test";
import { findCopiedFunctions } from "./copied-functions.ts";

const root = path.resolve(import.meta.dirname, "..");
const testCode = /\.test\.tsx?$|-browser\.tsx$|-driver\.tsx?$/u;

test("製品のコードに、同じ関数の写しがない", () => {
  const paths = globSync(["src/**/*.{ts,tsx}", "shared/**/*.ts", "server/{src,scripts}/**/*.ts"], {
    cwd: root,
  }).filter((file) => !testCode.test(file));

  expect(paths.length).toBeGreaterThan(0);
  expect(
    findCopiedFunctions(
      paths.map((file) => ({ path: file, text: readFileSync(path.join(root, file), "utf-8") })),
    ),
  ).toEqual([]);
});

const byOrder = `function byOrder(left: Ordered, right: Ordered): number {
  return left.order - right.order;
}`;

test("書式、コメント、export だけが違う写しを見つけ、場所と直し方を出す", () => {
  const copied = `import x from "x";
/** 並び順。 */
export function byOrder(left: Ordered,
  right: Ordered): number {
  // 小さい順
  return left.order - right.order
}`;

  expect(
    findCopiedFunctions([
      { path: "a.ts", text: byOrder },
      { path: "b.ts", text: copied },
    ]),
  ).toEqual([
    "byOrder が a.ts:1 と b.ts:3 にあります。1つだけ残して export し、ほかは import してください。",
  ]);
});

test("アロー関数の写しも見つける", () => {
  const text = "const double = (value: number) => value * 2;";

  expect(
    findCopiedFunctions([
      { path: "a.ts", text },
      { path: "b.ts", text: `export ${text}` },
    ]),
  ).toHaveLength(1);
});

test.for([
  {
    difference: "中身",
    text: byOrder.replace("left.order - right.order", "right.order - left.order"),
  },
  { difference: "名前", text: byOrder.replace("byOrder", "byPriority") },
])("$differenceが違う関数は、写しとみなさない", ({ text }) => {
  expect(
    findCopiedFunctions([
      { path: "a.ts", text: byOrder },
      { path: "b.ts", text },
    ]),
  ).toEqual([]);
});

test("何もしない関数は、写しとみなさない", () => {
  const text = "const noCleanup = () => {};";

  expect(
    findCopiedFunctions([
      { path: "a.ts", text },
      { path: "b.ts", text },
    ]),
  ).toEqual([]);
});
