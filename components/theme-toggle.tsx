"use client";

import { Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";

import { Button } from "@/components/ui/button";

/**
 * One-click night-mode toggle. The theme infrastructure already exists
 * (next-themes `attribute="class"` in `components/theme-provider.tsx`,
 * `.dark` tokens + `@custom-variant dark` in `app/globals.css`); this
 * button only exposes it in the UI (there is also a hidden `d`-key
 * hotkey in the provider). Icon swap is CSS-driven via the `dark:`
 * variant, so no mounted-state gate / hydration flicker is needed; the
 * click handler reads `resolvedTheme` (system-aware) after mount.
 * The choice persists via next-themes (localStorage `theme`).
 */
export function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme();

  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      className="relative"
      aria-label="Toggle night mode"
      title="Toggle night mode"
      onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
    >
      <Sun
        className="rotate-0 scale-100 transition-all dark:-rotate-90 dark:scale-0"
        aria-hidden
      />
      <Moon
        className="absolute rotate-90 scale-0 transition-all dark:rotate-0 dark:scale-100"
        aria-hidden
      />
      <span className="sr-only">Toggle night mode</span>
    </Button>
  );
}
