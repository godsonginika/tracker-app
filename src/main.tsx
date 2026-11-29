import { createRoot } from "react-dom/client";
import App from "./App";

const rootElement = document.getElementById("root");
if (!rootElement) {
  throw new Error("Tracker could not find its React root element.");
}

// StrictMode is intentionally not enabled in this bridge release: the legacy
// adapter wires imperative DOM listeners and must be started only once.
createRoot(rootElement).render(<App />);

// Fade the opening screen (logo + name) out once the app is ready. It stays up for at least ~1.2s
// since the page began loading, so it is actually seen rather than flashing past.
const splash = document.getElementById("boot-splash");
if (splash) {
  const minimumShown = new Promise<void>(resolve => setTimeout(resolve, Math.max(0, 1200 - performance.now())));
  const fontsReady = document.fonts?.ready ? Promise.race([document.fonts.ready, new Promise(resolve => setTimeout(resolve, 1500))]) : Promise.resolve();
  Promise.all([minimumShown, fontsReady]).then(() => requestAnimationFrame(() => {
    splash.classList.add("hide");
    setTimeout(() => splash.remove(), 800);
  }));
}
