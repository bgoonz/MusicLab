import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./app/App";
import { createLocalServices } from "./app/services";
import "./styles.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App services={createLocalServices()} />
  </StrictMode>,
);
