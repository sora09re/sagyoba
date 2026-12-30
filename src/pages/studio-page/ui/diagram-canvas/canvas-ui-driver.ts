import { page, userEvent } from "vite-plus/test/browser/context";

export function findEnabledButton(name: string): Element | undefined {
  return page
    .getByRole("button", { name, exact: true })
    .elements()
    .find((element) => element instanceof HTMLButtonElement && !element.disabled);
}

export async function withTimeout(name: string, action: Promise<void>): Promise<void> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      reject(new Error(`"${name}" did not finish`));
    }, 5000);
  });
  try {
    await Promise.race([action, timeout]);
  } finally {
    clearTimeout(timer);
  }
}

export function elementAt<T extends Element>(elements: readonly T[], index: number): T | undefined {
  return elements.length === 0 ? undefined : elements[index % elements.length];
}

function clamp(value: number, max: number): number {
  return Math.min(Math.max(value, 8), max - 8);
}

export async function dragElementBy(
  container: HTMLElement,
  element: HTMLElement | undefined,
  move: { readonly dx: number; readonly dy: number },
) {
  const pane = container.querySelector<HTMLElement>(".react-flow__pane");
  if (element === undefined || pane === null) return;
  const bounds = element.getBoundingClientRect();
  const paneBounds = pane.getBoundingClientRect();
  const centerX = bounds.left + bounds.width / 2 - paneBounds.left;
  const centerY = bounds.top + bounds.height / 2 - paneBounds.top;
  await withTimeout(
    "drag",
    userEvent.dragAndDrop(element, pane, {
      force: true,
      steps: 6,
      sourcePosition: { x: bounds.width / 2, y: bounds.height / 2 },
      targetPosition: {
        x: clamp(centerX + move.dx, paneBounds.width),
        y: clamp(centerY + move.dy, paneBounds.height),
      },
    }),
  );
}

export async function selectAllWithRectangle(container: HTMLElement) {
  const pane = container.querySelector<HTMLElement>(".react-flow__pane");
  if (pane === null) return;
  const bounds = pane.getBoundingClientRect();
  await userEvent.keyboard("{Shift>}");
  await withTimeout(
    "box select",
    userEvent.dragAndDrop(pane, pane, {
      force: true,
      sourcePosition: { x: 4, y: 4 },
      targetPosition: { x: bounds.width - 4, y: bounds.height - 4 },
    }),
  );
  await userEvent.keyboard("{/Shift}");
}
