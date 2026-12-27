import type { SequenceArrowMarker } from "../../../entities/sequence-diagram";

export function toSequenceMarkerStart(marker: SequenceArrowMarker): string | undefined {
  return marker === "both-arrows" ? "url(#sequence-arrowhead)" : undefined;
}

export function toSequenceMarkerEnd(marker: SequenceArrowMarker): string | undefined {
  if (marker === "arrow" || marker === "both-arrows") {
    return "url(#sequence-arrowhead)";
  }

  if (marker === "cross") {
    return "url(#sequence-cross)";
  }

  if (marker === "open") {
    return "url(#sequence-open-arrowhead)";
  }

  return undefined;
}
