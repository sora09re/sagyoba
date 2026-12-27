import { MantineProvider } from "@mantine/core";
import { createRoot } from "react-dom/client";
import { afterEach, expect, it } from "vite-plus/test";
import { page } from "vite-plus/test/browser/context";
import { classDiagramTemplate } from "../../../entities/class-diagram";
import { erDiagramTemplate } from "../../../entities/er-diagram";
import { stateDiagramTemplate } from "../../../entities/state-diagram";
import { ClassDiagramCanvas } from "./class-diagram-canvas/class-diagram-canvas";
import { ErDiagramCanvas } from "./er-diagram-canvas/er-diagram-canvas";
import { StateDiagramCanvas } from "./state-diagram-canvas/state-diagram-canvas";
import "@mantine/core/styles.css";
import "./studio-page.css";

let cleanup = () => {};

afterEach(() => {
  cleanup();
});

const props = {
  onClearSelection: () => {},
  onEdit: () => Promise.reject(new Error("保存できません")),
  onSelect: () => {},
  selection: undefined,
};

it.each([
  ["class", () => <ClassDiagramCanvas {...props} diagram={classDiagramTemplate} />],
  ["ER", () => <ErDiagramCanvas {...props} diagram={erDiagramTemplate} />],
  ["state", () => <StateDiagramCanvas {...props} diagram={stateDiagramTemplate} />],
])(
  "tells that arranging a %s diagram failed, and lets it be tried again",
  async (_, renderCanvas) => {
    const container = document.createElement("div");
    container.className = "app-shell";
    document.body.append(container);
    const root = createRoot(container);
    cleanup = () => {
      root.unmount();
      container.remove();
    };
    root.render(<MantineProvider>{renderCanvas()}</MantineProvider>);
    const button = page.getByRole("button", { name: "自動整列", exact: true });
    await button.click();
    await expect
      .element(page.getByText("自動整列に失敗しました。もう一度お試しください。"))
      .toBeVisible();
    await expect.element(button).toBeEnabled();
  },
);
