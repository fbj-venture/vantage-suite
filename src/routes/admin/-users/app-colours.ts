// Background and text classes for an app's Badge, using the --*-app colours from styles.css.
// Full class names, so Tailwind can see them. Text is dark on the lighter app colours
// (Admin, Shepherding) and white on the rest, to keep the label readable.
const APP_COLOURS: Record<string, string> = {
  Admin: "bg-app-admin text-neutral-900",
  People: "bg-app-people text-white",
  Serving: "bg-app-serving text-white",
  Groups: "bg-app-groups text-white",
  Shepherding: "bg-app-shepherding text-neutral-900",
  Calendar: "bg-app-calendar text-white",
}

/** className for `<Badge>` showing this app; unknown apps fall back to the secondary look. */
export const appBadgeClass = (app: string) =>
  APP_COLOURS[app] ?? "bg-secondary text-secondary-foreground"

// Text colour for an app's name, from the same --*-app colours. Full class names for Tailwind.
const APP_TEXT_COLOURS: Record<string, string> = {
  Admin: "text-app-admin",
  People: "text-app-people",
  Serving: "text-app-serving",
  Groups: "text-app-groups",
  Shepherding: "text-app-shepherding",
  Calendar: "text-app-calendar",
}

/** className colouring an app's name as text; unknown apps keep the default muted colour. */
export const appTextClass = (app: string) => APP_TEXT_COLOURS[app] ?? "text-muted-foreground"
