import { elementIdAttributes, findCandidates, findWidest } from "./comment-anchor";

export type ElementFinder = {
  readonly findById: (id: string) => Element | undefined;
  readonly stop: () => void;
};

/**
 * ID の付いた要素を、毎フレーム探せるようにする。
 * 図の全体を探した結果を覚え、要素が増減するか ID が変わったときに探し直す。
 */
export function createElementFinder(surface: Element): ElementFinder {
  const found = new Map<string, readonly Element[]>();
  const observer = new MutationObserver(() => {
    found.clear();
  });
  observer.observe(surface, {
    attributeFilter: elementIdAttributes,
    childList: true,
    subtree: true,
  });

  return {
    findById: (id) => {
      const candidates = found.get(id) ?? findCandidates(surface, id);
      found.set(id, candidates);
      return findWidest(candidates);
    },
    stop: () => {
      observer.disconnect();
    },
  };
}
