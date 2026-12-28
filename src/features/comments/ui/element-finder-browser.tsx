import { afterEach, expect, it } from "vite-plus/test";
import { createElementFinder } from "./element-finder";

let cleanup = () => {};

afterEach(() => {
  cleanup();
});

function prepare(html: string) {
  const surface = document.createElement("div");
  surface.innerHTML = html;
  document.body.append(surface);
  const finder = createElementFinder(surface);
  cleanup = () => {
    finder.stop();
    surface.remove();
  };
  return { finder, surface };
}

it("finds an element that is added, replaced, or renamed later", async () => {
  const { finder, surface } = prepare("");
  expect(finder.findById("a")).toBeUndefined();

  surface.innerHTML = '<div data-card-id="a">1</div>';
  await expect.poll(() => finder.findById("a")?.textContent).toBe("1");

  surface.innerHTML = '<div data-card-id="a">2</div>';
  await expect.poll(() => finder.findById("a")?.textContent).toBe("2");

  for (const card of surface.querySelectorAll<HTMLElement>("div")) card.dataset.cardId = "b";
  await expect.poll(() => finder.findById("a")).toBeUndefined();
  expect(finder.findById("b")?.textContent).toBe("2");
});

it("chooses the wider element at each call", () => {
  const { finder, surface } = prepare(
    '<div data-participant-id="p" style="width:100px">見出し</div><div data-participant-id="p" style="width:10px">線</div>',
  );
  expect(finder.findById("p")?.textContent).toBe("見出し");
  surface.querySelector<HTMLElement>("div")?.style.setProperty("width", "1px");
  expect(finder.findById("p")?.textContent).toBe("線");
});
