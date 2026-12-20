import { createFileRoute } from "@tanstack/react-router"

import { AppLayout } from "#/components/app-layout"
import { getAppUser } from "#/permissions/app-access"

// Layout route for everything under /groups. It renders inside the root document, so the root
// head, stylesheet and theme script all still apply; only what is set here is overridden. The
// app theme (-groups.css, imported by styles.css) applies because AppLayout marks the page.
export const Route = createFileRoute("/groups")({
  head: () => ({
    meta: [{ title: "Groups | Vantage Suite" }],
  }),
  // Redirects away unless the user has a level in Groups, and loads their permissions so the
  // account menu (which reads their preferences) and the header never wait on them.
  loader: ({ context }) => getAppUser(context.queryClient, "groups"),
  component: GroupsLayout,
})

function GroupsLayout() {
  const user = Route.useLoaderData()
  return <AppLayout app="groups" user={user} />
}
