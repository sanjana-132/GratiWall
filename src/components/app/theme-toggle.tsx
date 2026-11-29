"use client";

import { useEffect, useState } from "react";
import { useTheme } from "next-themes";
import { Moon, Sun, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";

/**
 * Light/dark mode toggle. Renders a small skeleton until mounted (to avoid a
 * hydration mismatch, since the resolved theme is only known on the client).
 */
export function ThemeToggle() {
  const { theme, setTheme, resolvedTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  // Standard next-themes mount-detection pattern to avoid hydration mismatch.
  // The resolved theme is only known on the client, so we render a placeholder
  // until mounted.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => setMounted(true), []);

  if (!mounted) {
    return (
      <Button
        variant="ghost"
        size="sm"
        className="size-9 p-0"
        aria-label="Toggle theme"
        disabled
      >
        <Loader2 className="size-4" />
      </Button>
    );
  }

  const isDark = (resolvedTheme ?? theme) === "dark";
  return (
    <Button
      variant="ghost"
      size="sm"
      className="size-9 p-0"
      aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
      onClick={() => setTheme(isDark ? "light" : "dark")}
    >
      {isDark ? <Sun className="size-4" /> : <Moon className="size-4" />}
    </Button>
  );
}
