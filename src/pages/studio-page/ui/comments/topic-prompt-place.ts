import { belowGap, edgeGap, handleGap, isOverlapping, limit, toUnion } from "./place-geometry";

export function toClearOfTopics(
  surface: HTMLElement,
  frameBox: DOMRect,
  item: HTMLElement,
  element: Element,
): string | undefined {
  const own = element.querySelector<HTMLElement>("[data-prompt-obstacle]");
  if (own === null) return undefined;
  const size = { height: item.offsetHeight, width: item.offsetWidth };
  const box = own.getBoundingClientRect();
  const obstacles = [...surface.querySelectorAll("[data-prompt-obstacle]")].map((obstacle) =>
    obstacle.getBoundingClientRect(),
  );
  const isClear = (place: DOMRect) => !obstacles.some((obstacle) => isOverlapping(obstacle, place));
  const beside = toOpenSide(surface, own, size);
  if (beside !== undefined && isFitting(beside, frameBox) && isClear(beside))
    return toTranslate(beside, frameBox);
  const centered = box.left + (box.width - size.width) / 2 - frameBox.x;
  const left = frameBox.x + limit(centered, size.width, frameBox.width, handleGap);
  const toDistance = (place: DOMRect) =>
    place.top >= box.bottom ? place.top - box.bottom : box.top - place.bottom;
  const nearest = obstacles
    .flatMap(({ bottom, top }) => [bottom + belowGap, top - belowGap - size.height])
    .map((top) => new DOMRect(left, top, size.width, size.height))
    .filter((place) => isFitting(place, frameBox) && toDistance(place) >= belowGap)
    .toSorted((one, other) => toDistance(one) - toDistance(other))
    .find((place) => isClear(place));
  return nearest && toTranslate(nearest, frameBox);
}

function toOpenSide(
  surface: HTMLElement,
  own: HTMLElement,
  { height, width }: { readonly height: number; readonly width: number },
): DOMRect | undefined {
  const { openSide } = own.dataset;
  if (openSide === undefined) return undefined;
  const id = own.closest<HTMLElement>("[data-id]")?.dataset.id ?? "";
  const button = surface.querySelector(`[data-prompt-beside="${CSS.escape(id)}"]`);
  const box = own.getBoundingClientRect();
  const base = button === null ? box : toUnion(box, button.getBoundingClientRect());
  const left = openSide === "right" ? base.right + belowGap : base.left - width - belowGap;
  return new DOMRect(left, box.top + (box.height - height) / 2, width, height);
}

function isFitting(place: DOMRect, frameBox: DOMRect): boolean {
  return (
    place.left >= frameBox.left + handleGap &&
    place.right <= frameBox.right - handleGap &&
    place.top >= frameBox.top + edgeGap &&
    place.bottom <= frameBox.bottom - edgeGap
  );
}

function toTranslate({ left, top }: DOMRect, frameBox: DOMRect): string {
  return `${left - frameBox.x}px ${top - frameBox.y}px`;
}
