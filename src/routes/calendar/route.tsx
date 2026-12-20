import { createFileRoute } from "@tanstack/react-router"

import { AppLayout } from "#/components/app-layout"
import { getAppUser } from "#/permissions/app-access"

// Layout route for everything under /calendar. It renders inside the root document, so the root
// head, stylesheet and theme script all still apply; only what is set here is overridden. The
// app theme (-calendar.css, imported by styles.css) applies because AppLayout marks the page.
export const Route = createFileRoute("/calendar")({
  head: () => ({
    meta: [{ title: "Calendar | Vantage Suite" }],
  }),
  // Redirects away unless the user has a level in Calendar, and loads their permissions so the
  // account menu (which reads their preferences) and the header never wait on them.
  loader: ({ context }) => getAppUser(context.queryClient, "calendar"),
  component: CalendarLayout,
})

function CalendarLayout() {
  const user = Route.useLoaderData()
  return <AppLayout app="calendar" user={user} />
}
