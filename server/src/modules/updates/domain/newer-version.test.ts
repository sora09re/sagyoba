import { describe, expect, it } from "vite-plus/test";
import { AppVersionSchema } from "#shared/values.ts";
import { isNewer } from "./newer-version.ts";

describe(isNewer, () => {
  it.each([
    ["0.1.10", "0.1.9", true],
    ["0.2.0", "0.1.55", true],
    ["1.0.0", "0.99.99", true],
    ["0.1.55", "0.1.55", false],
    ["0.1.9", "0.1.10", false],
  ])("compares %s with %s by number", (version, current, expected) => {
    expect(isNewer(AppVersionSchema.parse(version), AppVersionSchema.parse(current))).toBe(
      expected,
    );
  });
});
