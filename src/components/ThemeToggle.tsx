"use client";

import { Moon, Sun } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { useTheme } from "@/hooks/use-theme";

const LABELS = { light: "Light mode", dark: "Dark mode", system: "System theme" };
const ICONS = {
  light: <Sun className="w-5 h-5" />,
  dark: <Moon className="w-5 h-5" />,
  system: <Sun className="w-5 h-5 opacity-60" />,
};
const NEXT: Record<Theme, Theme> = { light: "dark", dark: "system", system: "light" };
type Theme = "light" | "dark" | "system";

export function ThemeToggle() {
  const { theme, setTheme } = useTheme();
  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            size="icon"
            variant="outline"
            onClick={() => setTheme(NEXT[theme])}
            aria-label={LABELS[theme]}
            title={LABELS[theme]}
          >
            {ICONS[theme]}
          </Button>
        </TooltipTrigger>
        <TooltipContent>{LABELS[theme]}</TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
