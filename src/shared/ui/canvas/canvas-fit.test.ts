import { expect, it, vi } from "vite-plus/test";
import { canvasFitOptions, fitCanvas } from "./canvas-fit";

it("fits the whole diagram without waiting for an animation that may never end", () => {
  const fitView = vi.fn<() => Promise<boolean>>(() => new Promise(() => {}));
  fitCanvas({ fitView });
  expect(fitView).toHaveBeenCalledWith({ ...canvasFitOptions, duration: 200 });
});
