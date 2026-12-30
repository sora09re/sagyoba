export const edgeGap = 8;
export const handleGap = 30;
export const belowGap = 14;

export function isOverlapping(left: DOMRect, right: DOMRect): boolean {
  return (
    left.right >= right.left &&
    left.left <= right.right &&
    left.bottom >= right.top &&
    left.top <= right.bottom
  );
}

export function toUnion(left: DOMRect, right: DOMRect): DOMRect {
  const x = Math.min(left.x, right.x);
  const y = Math.min(left.y, right.y);
  return new DOMRect(
    x,
    y,
    Math.max(left.right, right.right) - x,
    Math.max(left.bottom, right.bottom) - y,
  );
}

export function limit(value: number, size: number, space: number, gap: number): number {
  return Math.max(gap, Math.min(value, space - size - gap));
}
