import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import "./globals.css";
import { registerPWA } from "./hooks/usePWA";

createRoot(document.getElementById("root")!).render(<App />);

// Register service worker for PWA support
if (typeof window !== "undefined" && "serviceWorker" in navigator) {
  registerPWA();
}
