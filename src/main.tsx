import { createRoot } from "react-dom/client";
import { App } from "./App";
import { StoreProvider } from "./store";
import "@fontsource/anek-latin/400.css";
import "@fontsource/anek-latin/600.css";
import "@fontsource/anek-latin/700.css";
import "@fontsource/anek-kannada/400.css";
import "@fontsource/anek-kannada/600.css";
import "@fontsource/anek-kannada/700.css";
import "@fontsource/anek-devanagari/400.css";
import "@fontsource/anek-devanagari/600.css";
import "@fontsource/anek-devanagari/700.css";
import "./index.css";

if (import.meta.env.PROD && "serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js").catch(() => {});
  });
}

createRoot(document.getElementById("root")!).render(
  <StoreProvider>
    <App />
  </StoreProvider>,
);
