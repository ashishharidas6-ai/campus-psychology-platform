import { useCallback, useEffect, useState } from "react";

type Theme = "light" | "dark" | "system";

const STORAGE_KEY = "campus-care-ui-theme";

export function useTheme() {
  const [theme, setThemeState] = useState<Theme>("system");
  const [mounted, setMounted] = useState(false);

  const applyTheme = useCallback((next: Theme) => {
    setThemeState(next);
    if (typeof window === "undefined") {
      return;
    }
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Ignore when storage is unavailable
    }
    const html = document.documentElement;
    html.classList.remove("light", "dark");
    const resolved =
      next === "system"
        ? window.matchMedia("(prefers-color-scheme: dark)").matches
          ? "dark"
          : "light"
        : next;
    if (resolved === "dark") {
      html.classList.add("dark");
    } else {
      html.classList.add("light");
    }
  }, []);

  useEffect(() => {
    setMounted(true);
    let stored: Theme | null = null;
    try {
      stored = localStorage.getItem(STORAGE_KEY) as Theme;
    } catch {
      // Ignore when storage is unavailable
    }
    applyTheme(stored ?? "system");

    const mql = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => {
      setThemeState((current) => {
        if (current === "system") {
          applyTheme("system");
        }
        return current;
      });
    };
    mql.addEventListener("change", onChange);
    return () => mql.removeEventListener("change", onChange);
  }, [applyTheme]);

  return { theme, setTheme: applyTheme, mounted };
}
