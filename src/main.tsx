import { createRoot } from "react-dom/client";
import { App } from "./App";
import { StoreProvider } from "./store";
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

// Ask the browser not to evict IndexedDB recordings / saved class under pressure.
void navigator.storage?.persisted?.().then((ok) => ok || navigator.storage.persist()).catch(() => {});

// Once idle, warm the lazy screen chunks so the service worker caches them for offline use.
if (import.meta.env.PROD) {
  const warm = () =>
    Promise.allSettled([
      import("./screens/School"), import("./screens/District"), import("./screens/Content"), import("./screens/Curriculum"),
      import("./screens/Benchmark"), import("./screens/Parent"), import("./screens/India"), import("./screens/Mela"),
      import("./screens/Self"), import("./screens/Numeracy"),
    ]);
  window.addEventListener("load", () => {
    const go = () => navigator.onLine && void warm();
    // 15 s: evaluating the chunks costs ~0.8 s of main thread (4x throttle), keep it clear of launch and audits.
    setTimeout(() => ("requestIdleCallback" in window ? requestIdleCallback(go) : go()), 15000);
  });
}
