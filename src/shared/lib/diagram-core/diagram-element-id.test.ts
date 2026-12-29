import { describe, expect, it } from "vite-plus/test";
import { createAvailableId } from "./diagram-element-id";

describe("diagram element IDs", () => {
  it("uses the first free suffix while preserving the prefix and separator", () => {
    expect(createAvailableId("node", [])).toBe("node_1");
    expect(createAvailableId("node", ["node_1", "node_2"])).toBe("node_3");
    expect(createAvailableId("node", ["node_3", "node_1"])).toBe("node_2");
  });

  it("does not confuse other prefixes or separators with an occupied ID", () => {
    expect(createAvailableId("class", ["node_1", "class-1", "class_01"])).toBe("class_1");
  });
});
