import { describe, expect, it } from "vite-plus/test";
import { toUpcomingLabel, toUpdatedAtLabel } from "./updated-at-label";

describe("the updated time in the diagram list", () => {
  const now = new Date(2026, 11, 18, 23, 0);

  it("shows the date and the time without seconds for this year", () => {
    expect(toUpdatedAtLabel(new Date(2026, 11, 18, 9, 5, 54).toISOString(), now)).toBe(
      "12/18 9:05",
    );
  });

  it("shows the year instead of the time for other years", () => {
    expect(toUpdatedAtLabel(new Date(2025, 0, 3, 9, 5).toISOString(), now)).toBe("2025/1/3");
  });

  it("keeps the time of a coming date in the next year", () => {
    expect(toUpcomingLabel(new Date(2027, 0, 1, 9, 5).toISOString(), now)).toBe("2027/1/1 9:05");
    expect(toUpcomingLabel(new Date(2026, 11, 19, 9, 5).toISOString(), now)).toBe("12/19 9:05");
  });
});
