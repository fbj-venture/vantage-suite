import { createFileRoute, redirect } from "@tanstack/react-router"

import { SignOutButton } from "#/components/sign-out-button"
import { useUserSignedIn } from "./admin/permissions"

export const Route = createFileRoute("/dashboard")({
  // Route guard: runs on the server for direct loads and on navigation, before the page renders.
  beforeLoad: async () => {
    // const user = await getSessionUser();
    const result = await useUserSignedIn()
    return result
      .match()
      .with("NotSignedIn", () => {
        throw redirect({ to: "/" })
      })
      .with("Success", ({ value }) => ({ user: value }))
      .exhaustive()
  },
  component: RouteComponent,
})

function RouteComponent() {
  const { user } = Route.useRouteContext()
  return (
    <div className="flex items-center justify-between p-6">
      <p>Signed in as {user.email}</p>
      <SignOutButton />
    </div>
  )
}
