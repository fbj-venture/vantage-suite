import { Link, Outlet, createFileRoute } from "@tanstack/react-router"
import { UserRoundCogIcon } from "lucide-react"

import { ThemeSwitcher } from "#/components/theme-switcher"
import { UserMenu } from "#/components/user-menu"
import { getAdminUser } from "#/permissions/app-access"
import { myPermissionsQuery } from "#/server/permissions.queries"

// Layout route for everything under /admin. It renders inside the root document, so the
// root head, stylesheet and theme script all still apply; only what is set here is overridden.
export const Route = createFileRoute("/admin")({
  head: () => ({
    // Child routes' head entries are merged after the root's; a later `title` wins.
    meta: [{ title: "Admin | Vantage Suite" }],
  }),
  // Returns the admin user (redirects away if not one), so the layout can show who is signed in.
  // The theme switcher reads the user's preferences, which are cached with their permissions, so
  // load them here and the header never waits on them.
  loader: async ({ context }) => {
    const user = await getAdminUser()
    await context.queryClient.query(myPermissionsQuery(user.id))
    return user
  },
  component: AdminLayout,
})

function AdminLayout() {
  const user = Route.useLoaderData()

  return (
    <>
      <header>
        <nav className="grid grid-cols-[1fr_auto_1fr] items-center gap-4 border-b px-6 py-3">
          {/* Left: app brand */}
          <Link
            to="/admin"
            className="flex items-center gap-2.5 font-display text-3xl font-bold text-app-admin no-underline hover:text-app-admin"
          >
            <UserRoundCogIcon className="size-7" />
            Admin
          </Link>

          {/* Centre: links and menus (to come) */}
          <div className="flex items-center justify-center gap-4" />

          {/* Right: theme and account */}
          <div className="flex items-center justify-end gap-2">
            <ThemeSwitcher userId={user.id} />
            <UserMenu user={user} />
          </div>
        </nav>
      </header>
      <main className="m-auto my-7 w-full max-w-screen-2xl px-6">
        <Outlet />
      </main>
    </>
  )
}
