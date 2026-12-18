import { SignOutButton } from "#/components/sign-out-button"
import { ThemeSwitcher } from "#/components/theme-switcher"
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemMedia,
  ItemTitle,
} from "@/components/ui/item"
import { createFileRoute, Link, redirect } from "@tanstack/react-router"
import { ChevronRightIcon, UserRoundCogIcon, UsersIcon } from "lucide-react"
import { getUserApps, isUserSignedIn } from "../permissions/app-access"

export const Route = createFileRoute("/dashboard")({
  // Route guard: runs on the server for direct loads and on navigation, before the page renders.
  beforeLoad: async () => {
    // const user = await getSessionUser();
    const result = await isUserSignedIn()
    return result
      .match()
      .with("NotSignedIn", () => {
        throw redirect({ to: "/" })
      })
      .with("Success", ({ value }) => ({ user: value }))
      .exhaustive()
  },
  // Prefetch into the Query cache (staleTime: Infinity), so later visits skip the fetch.
  loader: ({ context }) => {
    return getUserApps(context.queryClient)
  },
  component: RouteComponent,
})

function RouteComponent() {
  const userApps = Route.useLoaderData()

  // NOTES:
  // Use the Shadcn `empty` component if the user has
  // Otherwise list the Apps using their app-colour in a Shadcn `item` component

  const { user } = Route.useRouteContext()
  return (
    <>
      <nav className="flex items-center justify-between p-6 border-b">
        <p>Signed in as {user.email}</p>
        <div className="flex items-center gap-2">
          <ThemeSwitcher />
          <SignOutButton />
        </div>
      </nav>
      <main>
        <div className="w-2xl m-auto my-7 flex flex-col gap-3">
          {userApps.admin && (
            <Link to="/admin">
              <Item variant="outline">
                <ItemMedia variant="icon">
                  <UserRoundCogIcon className="size-5 text-app-admin" />
                </ItemMedia>
                <ItemContent>
                  <ItemTitle className="text-app-admin">Admin</ItemTitle>
                  <ItemDescription>
                    <p>
                      Manage users accounts, which applications in the suite they may access, and
                      what they may do in them.
                    </p>
                  </ItemDescription>
                </ItemContent>
                <ItemActions>
                  <ChevronRightIcon className="size-4" />
                </ItemActions>
              </Item>
            </Link>
          )}
          {userApps.people && (
            <Link to="/people">
              <Item variant="outline">
                <ItemMedia variant="icon">
                  <UsersIcon className="size-5 text-app-people" />
                </ItemMedia>
                <ItemContent>
                  <ItemTitle className="text-app-people">People</ItemTitle>
                  <ItemDescription>
                    <p>The list of everybody that the system knows about and their details.</p>
                  </ItemDescription>
                </ItemContent>
                <ItemActions>
                  <ChevronRightIcon className="size-4" />
                </ItemActions>
              </Item>
            </Link>
          )}
        </div>
      </main>
    </>
  )
}
