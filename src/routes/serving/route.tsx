import { createFileRoute } from "@tanstack/react-router"

import { AppLayout } from "#/components/app-layout"
import { getAppUser } from "#/permissions/app-access"

// Layout route for everything under /serving. It renders inside the root document, so the root
// head, stylesheet and theme script all still apply; only what is set here is overridden. The
// app theme (-serving.css, imported by styles.css) applies because AppLayout marks the page.
export const Route = createFileRoute("/serving")({
  head: () => ({
    meta: [{ title: "Serving | Vantage Suite" }],
  }),
  // Redirects away unless the user has a level in Serving, and loads their permissions so the
  // account menu (which reads their preferences) and the header never wait on them.
  loader: ({ context }) => getAppUser(context.queryClient, "serving"),
  component: ServingLayout,
})

function ServingLayout() {
  const user = Route.useLoaderData()
  return <AppLayout app="serving" user={user} />
}
