// First, so component modules (imported by App) come after it and can override it.
import "@fontsource-variable/inter/wght.css";
import "@fontsource/space-grotesk/latin-500.css";
import "@fontsource/space-grotesk/latin-700.css";
import "@fontsource/jetbrains-mono/latin-500.css";
import "./global.css";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./app/App";
import { createPlatform } from "./app/services";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App platform={createPlatform()} />
  </StrictMode>,
);
