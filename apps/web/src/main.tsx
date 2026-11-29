import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./app/App";
import { createPlatform } from "./app/services";
import "./styles.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App platform={createPlatform()} />
  </StrictMode>,
);
