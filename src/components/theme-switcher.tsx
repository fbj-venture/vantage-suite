import { MoonIcon, SunIcon } from "lucide-react"
import { useEffect, useRef, useState } from "react"
import { toast } from "sonner"

import { THEMES, type Theme } from "#/lib/preferences"
import { usePreferences, useSavePreferences } from "#/lib/use-preferences"
import { Button } from "@/components/ui/button"

export type { Theme }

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

/** Puts a theme on the page and remembers it in this browser, which the init script reads. */
function applyTheme(theme: Theme) {
  document.documentElement.classList.toggle("dark", theme === "dark")
  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme)
  } catch {
    // Storage unavailable (private mode): the theme still applies for this visit.
  }
}

/** The theme this browser has saved, or undefined if the user never chose one here. */
function readBrowserTheme(): Theme | undefined {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY)
    return THEMES.find((theme) => theme === saved)
  } catch {
    return undefined
  }
}

/**
 * The light/dark choice, shared by the header button and the account menu entry. The choice is kept in two places. This browser (localStorage) is what
 * the init script reads before first paint, so the page never flashes the wrong theme. The
 * user's account (their preferences) carries it to their other browsers and devices.
 */
export function useTheme(userId: string) {
  const { theme: savedTheme } = usePreferences(userId)
  const savePreferences = useSavePreferences(userId)

  // Start as "light" on both server and client so hydration matches, then read the real value.
  const [theme, setTheme] = useState<Theme>("light")

  // Once per visit, bring this browser and the account into line. The account wins, so a theme
  // chosen on another device applies here. If the account has none yet but this browser has an
  // explicit choice, that choice is saved to the account. Runs once, so a failed save later does
  // not flip the page back.
  const synced = useRef(false)
  useEffect(() => {
    if (synced.current) return
    synced.current = true

    if (savedTheme) {
      applyTheme(savedTheme)
      setTheme(savedTheme)
      return
    }
    setTheme(currentTheme())
    const browserTheme = readBrowserTheme()
    if (browserTheme) void savePreferences({ theme: browserTheme }).catch(() => {})
  }, [savedTheme, savePreferences])

  function toggle() {
    const next: Theme = theme === "dark" ? "light" : "dark"
    setTheme(next)
    applyTheme(next)
    savePreferences({ theme: next }).catch(() => {
      toast.error("Your theme could not be saved to your account.")
    })
  }

  return { theme, label: LABELS[theme], toggle }
}

/** The icon for a theme: a moon in dark, a sun in light. */
export function ThemeIcon({ theme }: { theme: Theme }) {
  const Icon = theme === "dark" ? MoonIcon : SunIcon
  return <Icon />
}

/** The light/dark button for the header. State comes from `useTheme`. */
export function ThemeSwitcher({
  theme,
  onToggle,
  className,
}: {
  theme: Theme
  onToggle: () => void
  className?: string
}) {
  return (
    <Button
      variant="outline"
      size="icon"
      className={className}
      onClick={onToggle}
      aria-label={`Theme: ${LABELS[theme]}. Click to switch.`}
      title={`Theme: ${LABELS[theme]}`}
    >
      <ThemeIcon theme={theme} />
    </Button>
  )
}
