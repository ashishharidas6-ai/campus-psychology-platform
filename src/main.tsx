import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import "./globals.css";
import { ThemeProvider } from "@/components/ThemeProvider";
import { registerPWA } from "./hooks/usePWA";

createRoot(document.getElementById("root")!).render(
  <ThemeProvider defaultTheme="light" enableSystem>
    <App />
  </ThemeProvider>,
);

// Register service worker for PWA support
if (typeof window !== "undefined" && "serviceWorker" in navigator) {
  registerPWA();
}
