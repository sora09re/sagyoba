import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { StudioPage } from "@/pages/studio-page";
import { language } from "@/shared/lib/i18n";
import { UiProvider } from "./providers/ui-provider";
import "@mantine/core/styles.css";
import "./styles.css";

const rootElement = document.querySelector("#root");

if (rootElement === null) {
  throw new Error("Root element was not found.");
}

document.documentElement.lang = language;

createRoot(rootElement).render(
  <StrictMode>
    <UiProvider>
      <StudioPage />
    </UiProvider>
  </StrictMode>,
);
