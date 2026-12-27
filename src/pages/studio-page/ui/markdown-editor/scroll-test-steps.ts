import { expect } from "vite-plus/test";

const nextFrame = () =>
  new Promise((resolve) => {
    requestAnimationFrame(resolve);
  });

/** 描いている途中の図が、なくなるまで待つ。 */
async function waitForDiagrams(scroller: HTMLElement) {
  await nextFrame();
  await nextFrame();
  await expect.poll(() => scroller.querySelector('[data-drawing="true"]')).toBeNull();
  await nextFrame();
}

/** 少しずつ端まで進み、頼んだ位置からのずれを返す。 */
export async function scrollToEnd(
  scroller: HTMLElement,
  step: number,
  moved: readonly number[] = [],
): Promise<readonly number[]> {
  const before = scroller.scrollTop;
  scroller.scrollTop += step;
  const asked = scroller.scrollTop;
  if (asked === before || moved.length === 120) return moved;
  await waitForDiagrams(scroller);
  return scrollToEnd(scroller, step, [...moved, Math.abs(scroller.scrollTop - asked)]);
}
