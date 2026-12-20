import { createFileRoute, getRouteApi } from "@tanstack/react-router"
import { useState } from "react"
import { toast } from "sonner"

import { AppBreadcrumb } from "#/components/app-breadcrumb"
import { SortableCards, type SortableCardDef } from "#/components/sortable-cards"
import { Label } from "#/components/ui/label"
import { Switch } from "#/components/ui/switch"
import { usePreferences, useSavePreferences } from "#/lib/use-preferences"
import { recentPeopleQuery } from "./-dashboard/dashboard.queries"
import { RecentPeopleCard } from "./-dashboard/recent-people-card"
import { SearchCard } from "./-dashboard/search-card"

export const Route = createFileRoute("/people/")({
  loader: ({ context }) => context.queryClient.query(recentPeopleQuery),
  component: PeopleDashboardPage,
})

const layout = getRouteApi("/people")

function PeopleDashboardPage() {
  const user = layout.useLoaderData()
  // The card order comes with the user's permissions, which the layout has already loaded.
  const { peopleDashboardOrder } = usePreferences(user.id)
  const savePreferences = useSavePreferences(user.id)

  // Shown on the search card's title bar, used by the search itself.
  const [includeInactive, setIncludeInactive] = useState(false)

  // The default order is the order listed here.
  const cards: SortableCardDef[] = [
    {
      key: "search",
      title: "Search",
      description: "Type a name to find a person.",
      action: (
        <div className="flex items-center gap-2">
          <Switch
            id="people-search-include-inactive"
            checked={includeInactive}
            onCheckedChange={setIncludeInactive}
          />
          <Label htmlFor="people-search-include-inactive">Inactive</Label>
        </div>
      ),
      children: <SearchCard includeInactive={includeInactive} />,
    },
    { key: "recent-people", title: "Recent people", children: <RecentPeopleCard /> },
  ]

  return (
    <div className="flex flex-col gap-6">
      <AppBreadcrumb current="People Dashboard" />
      <SortableCards
        id="people-dashboard-cards"
        cards={cards}
        order={peopleDashboardOrder ?? []}
        onOrderChange={(next) => {
          // The new order shows at once; if it cannot be saved it goes back and the user is told.
          savePreferences({ peopleDashboardOrder: next }).catch(() => {
            toast.error("Your card order could not be saved.")
          })
        }}
      />
    </div>
  )
}
