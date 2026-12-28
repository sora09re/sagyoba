import { expect, it } from "vite-plus/test";
import { getEdgeTypeOptions } from "./inspector-options";

it("offers only one-way arrows in the C4 diagrams", () => {
  expect(getEdgeTypeOptions("c4-deployment").map((option) => option.value)).toEqual([
    "normal-arrow",
    "dotted-arrow",
    "thick-arrow",
  ]);
});
