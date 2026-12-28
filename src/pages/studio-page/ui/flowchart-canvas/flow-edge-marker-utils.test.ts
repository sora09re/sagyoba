import { describe, expect, it } from "vite-plus/test";
import { toStableSvgId } from "../../../../shared/ui/canvas";
import { toFlowEdgeMarkerUrls } from "./flow-edge-marker-utils";

describe("toFlowEdgeMarkerUrls", () => {
  it("maps endpoint marker variants to SVG marker URLs", () => {
    expect(toFlowEdgeMarkerUrls("normal-arrow", "edge")).toEqual({
      markerEnd: "url(#edge-arrow)",
      markerStart: undefined,
    });
    expect(toFlowEdgeMarkerUrls("circle-arrow", "edge")).toEqual({
      markerEnd: "url(#edge-circle)",
      markerStart: undefined,
    });
    expect(toFlowEdgeMarkerUrls("cross-arrow", "edge")).toEqual({
      markerEnd: "url(#edge-cross)",
      markerStart: undefined,
    });
    expect(toFlowEdgeMarkerUrls("bidirectional-cross", "edge")).toEqual({
      markerEnd: "url(#edge-cross)",
      markerStart: "url(#edge-cross)",
    });
  });

  it("omits markers for line-only edge types", () => {
    expect(toFlowEdgeMarkerUrls("normal-line", "edge")).toEqual({
      markerEnd: undefined,
      markerStart: undefined,
    });
  });
});

describe("toStableSvgId", () => {
  it("keeps marker ids safe for SVG URL references", () => {
    expect(toStableSvgId("edge:with spaces/and/slashes")).toBe("edge-with-spaces-and-slashes");
  });
});
