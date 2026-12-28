import { describe, expect, it } from "vite-plus/test";
import {
  resolveClassRelationPresentation,
  toClassRelationMarkerPath,
} from "./class-relation-presentation";

describe("class relation presentation", () => {
  it("uses dashed lines for dependency and implementation", () => {
    expect(resolveClassRelationPresentation("dependency").dashed).toBe(true);
    expect(resolveClassRelationPresentation("implementation").dashed).toBe(true);
    expect(resolveClassRelationPresentation("extension").dashed).toBe(false);
  });

  it("places Mermaid source-side markers at the from class", () => {
    for (const type of ["aggregation", "composition", "extension", "implementation"] as const) {
      expect(resolveClassRelationPresentation(type).markerPosition).toBe("from");
      expect(toClassRelationMarkerPath(type, { x: 20, y: 30 }, { x: 120, y: 30 })).toMatch(
        /^M 20 30 /u,
      );
    }
  });

  it("places association and dependency arrows at the to class", () => {
    for (const type of ["association", "dependency"] as const) {
      expect(resolveClassRelationPresentation(type).markerPosition).toBe("to");
      expect(toClassRelationMarkerPath(type, { x: 20, y: 30 }, { x: 120, y: 30 })).toMatch(
        /^M 120 30 /u,
      );
    }
  });
});
