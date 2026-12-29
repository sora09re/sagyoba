import { describe, expect, it } from "vite-plus/test";
import { toFragmentTabWidth } from "./sequence-fragment-geometry";

describe("toFragmentTabWidth", () => {
  it("leaves horizontal padding around a break label", () => {
    expect(toFragmentTabWidth("break 中断条件", 344)).toBe(142);
  });

  it("grows for long labels without exceeding the fragment", () => {
    expect(toFragmentTabWidth("critical とても長い重要区間の条件", 240)).toBe(220);
  });
});
