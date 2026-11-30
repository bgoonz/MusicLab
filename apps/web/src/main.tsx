// First, so component modules (imported by App) come after it and can override it.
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
