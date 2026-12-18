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
