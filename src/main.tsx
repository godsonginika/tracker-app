import { createRoot } from "react-dom/client";
import App from "./App";

const rootElement = document.getElementById("root");
if (!rootElement) {
  throw new Error("Tracker could not find its React root element.");
}

// StrictMode is intentionally not enabled in this bridge release: the legacy
// adapter wires imperative DOM listeners and must be started only once.
createRoot(rootElement).render(<App />);
