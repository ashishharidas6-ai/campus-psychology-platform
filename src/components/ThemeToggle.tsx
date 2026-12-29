"use client";

import { useTheme } from "./ThemeProvider";
import { Sun, Moon } from "lucide-react";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";

export function ThemeToggle() {
  const { theme, setTheme } = useTheme();

  return (
    <button
      onClick={() => setTheme(theme === "light" ? "dark" : "light")}
      className="rounded-full p-1.5 transition-colors hover:bg-accent"
      aria-label={theme === "light" ? "Switch to dark mode" : "Switch to light mode"}
    >
      <Switch
        checked={theme === "dark"}
        onCheckedChange={() =>
          setTheme(theme === "light" ? "dark" : "light")
        }
        className="h-5 w-9 peer"
      />
      <span className="absolute inset-0 flex items-center justify-center pointer-events-none">
        {theme === "dark" ? (
          <Sun className="w-3 h-3 text-yellow-500" />
        ) : (
          <Moon className="w-3 h-3 text-slate-600" />
        )}
      </span>
    </button>
  );
}
