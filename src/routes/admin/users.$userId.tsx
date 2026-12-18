import { createFileRoute, notFound } from "@tanstack/react-router"

import { UserDetail } from "./-users/user-detail"
import { adminUserQuery } from "./-users/user.queries"

// Read-only profile of one user. Each part of the account is edited in its own dialog.
// The admin layout above supplies the nav bar and the admin guard.
export const Route = createFileRoute("/admin/users/$userId")({
  head: () => ({ meta: [{ title: "User | Admin | Vantage Suite" }] }),
  loader: async ({ context, params }) => {
    const detail = await context.queryClient.query(adminUserQuery(params.userId))
    if (!detail) throw notFound()
  },
  notFoundComponent: () => <p className="text-muted-foreground">That user does not exist.</p>,
  component: UserPage,
})

function UserPage() {
  const { userId } = Route.useParams()
  return <UserDetail userId={userId} />
}
