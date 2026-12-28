import { useState } from "react";
import type { FlowchartEdgeEndpoint } from "../model/types";
import type { SelectedElement } from "../model/selected-element";

type TapConnectionInput = {
  readonly onConnectElements: (from: FlowchartEdgeEndpoint, to: FlowchartEdgeEndpoint) => void;
  readonly onSelectElement: (element: SelectedElement) => void;
  readonly selectedElement: SelectedElement | undefined;
};

/**
 * ノードを2つ順に押して、線でつなぐ。指では、ノードの端の小さな点を引っぱりにくい。
 * つなぐ元は選んだままにしておき、選択が外れたら、つなぐのもやめる。
 */
export function useTapConnection({
  onConnectElements,
  onSelectElement,
  selectedElement,
}: TapConnectionInput) {
  const [sourceId, setSourceId] = useState<string>();
  const source =
    selectedElement?.type === "node" && selectedElement.id === sourceId
      ? selectedElement
      : undefined;

  return {
    cancel: () => {
      setSourceId(undefined);
    },
    isConnecting: source !== undefined,
    selectElement: (element: SelectedElement) => {
      if (source !== undefined && element.id === source.id) return;
      setSourceId(undefined);
      if (source !== undefined && element.type === "node") onConnectElements(source, element);
      else onSelectElement(element);
    },
    start: () => {
      setSourceId(selectedElement?.id);
    },
  };
}
