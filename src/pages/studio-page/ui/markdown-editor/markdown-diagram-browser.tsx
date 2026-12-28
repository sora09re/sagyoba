import { MantineProvider } from "@mantine/core";
import { createRoot } from "react-dom/client";
import { afterEach, expect, it } from "vite-plus/test";
import { page } from "vite-plus/test/browser/context";
import { MarkdownDiagram } from "../../../../shared/ui/markdown-preview";

let cleanup = () => {};

afterEach(() => {
  cleanup();
});

/** 描き終わるまでに、コードが一度でも出たかを覚える。 */
function render(code: string) {
  const container = document.createElement("div");
  document.body.append(container);
  let hasShownCode = false;
  const observer = new MutationObserver(() => {
    hasShownCode ||= container.querySelector("pre") !== null;
  });
  observer.observe(container, { childList: true, subtree: true });
  const root = createRoot(container);
  root.render(
    <MantineProvider>
      <MarkdownDiagram code={code} />
    </MantineProvider>,
  );
  cleanup = () => {
    observer.disconnect();
    root.unmount();
    container.remove();
  };
  return () => hasShownCode;
}

it("never shows the code while the diagram is being drawn", async () => {
  const hasShownCode = render("flowchart LR\n  a --> b");
  await expect.element(page.getByRole("figure", { name: "図" })).toBeInTheDocument();
  expect(hasShownCode()).toBe(false);
});

it("shows the code with the reason when it cannot be drawn", async () => {
  const hasShownCode = render("flowchart LR\n  a --");
  await expect.element(page.getByText(/^図にできません/u)).toBeVisible();
  expect(hasShownCode()).toBe(true);
});
