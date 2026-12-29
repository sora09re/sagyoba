import { describe, expect, it } from "vite-plus/test";

import { findCreatedId } from "./created-id";

describe("findCreatedId", () => {
  it("returns the id that appeared after the edit", () => {
    expect(findCreatedId([{ id: "a" }], [{ id: "a" }, { id: "b" }])).toBe("b");
  });

  it("returns undefined when the edit added nothing", () => {
    expect(findCreatedId([{ id: "a" }], [{ id: "a" }])).toBeUndefined();
    expect(findCreatedId([], [])).toBeUndefined();
  });
});
