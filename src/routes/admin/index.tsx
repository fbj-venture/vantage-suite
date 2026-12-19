import { createFileRoute } from "@tanstack/react-router"

import { UsersBreadcrumb } from "./-users/users-breadcrumb"
import { UsersTable } from "./-users/users-table"
import { adminUsersQuery } from "./-users/users.queries"

export const Route = createFileRoute("/admin/")({
  // Prefetch so the table renders with data on first paint. The saved rows per page comes with the
  // user's preferences, which the admin layout has already loaded.
  loader: ({ context }) => context.queryClient.query(adminUsersQuery),
  component: AdminUsersPage,
})

function AdminUsersPage() {
  return (
    <div className="flex flex-col gap-6">
      <UsersBreadcrumb />
      <div>
        <h1 className="font-display text-2xl font-bold">Users</h1>
        <p className="text-sm text-muted-foreground">
          Everyone with an account in the suite, including banned users.
        </p>
      </div>
      <UsersTable />
    </div>
  )
}
