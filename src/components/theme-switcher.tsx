import { MoonIcon, SunIcon } from "lucide-react"
import { useEffect, useState } from "react"

import { Button } from "@/components/ui/button"

export type Theme = "light" | "dark"

export const THEME_STORAGE_KEY = "theme"

/**
 * Inline script for the document <head>. Runs before first paint so the right class is on
 * <html> already, which avoids a flash of the wrong theme. With nothing saved yet it follows
 * the OS preference. Keep it self-contained: it is serialized to a string and cannot
 * reference anything from this module.
 */
export const themeInitScript = `(function(){try{var t=localStorage.getItem("${THEME_STORAGE_KEY}");var d=t==="dark"||(t!=="light"&&window.matchMedia("(prefers-color-scheme: dark)").matches);document.documentElement.classList.toggle("dark",d)}catch(e){}})()`

const LABELS: Record<Theme, string> = { light: "Light", dark: "Dark" }

/** What the page is showing right now, which the init script has already applied to <html>. */
function currentTheme(): Theme {
  return document.documentElement.classList.contains("dark") ? "dark" : "light"
}

export function ThemeSwitcher() {
  // Start as "light" on both server and client so hydration matches, then read the real value.
  const [theme, setTheme] = useState<Theme>("light")

  useEffect(() => {
    setTheme(currentTheme())
  }, [])

  function toggle() {
    const next: Theme = theme === "dark" ? "light" : "dark"
    setTheme(next)
    document.documentElement.classList.toggle("dark", next === "dark")
    try {
      localStorage.setItem(THEME_STORAGE_KEY, next)
    } catch {
      // Storage unavailable (private mode): the theme still applies for this visit.
    }
  }

  const Icon = theme === "dark" ? MoonIcon : SunIcon

  return (
    <Button
      variant="outline"
      size="icon"
      onClick={toggle}
      aria-label={`Theme: ${LABELS[theme]}. Click to switch.`}
      title={`Theme: ${LABELS[theme]}`}
    >
      <Icon />
    </Button>
  )
}
