import { expect, it } from "vite-plus/test";
import { limitZoom, toFitZoom, toOpeningZoom } from "./sequence-zoom-geometry";

const stage = { clientHeight: 672, clientWidth: 500 };

it("fits the whole diagram above the toolbar, and never enlarges it", () => {
  expect(toFitZoom(stage, { height: 600, width: 1000 })).toBe(0.5);
  expect(toFitZoom(stage, { height: 2400, width: 500 })).toBe(0.25);
  expect(toFitZoom(stage, { height: 100, width: 100 })).toBe(1);
});

it("opens at a readable size", () => {
  expect(toOpeningZoom(stage, { height: 5000, width: 625 })).toBe(0.8);
  expect(toOpeningZoom(stage, { height: 100, width: 5000 })).toBe(0.7);
  expect(toOpeningZoom(stage, { height: 100, width: 100 })).toBe(1);
});

it("keeps the zoom within the limits", () => {
  expect([limitZoom(0.01), limitZoom(1.5), limitZoom(9)]).toEqual([0.2, 1.5, 2]);
});
