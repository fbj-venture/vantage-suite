import { createFileRoute, getRouteApi, useNavigate } from "@tanstack/react-router"
import { UsersIcon } from "lucide-react"
import { useState } from "react"
import { toast } from "sonner"

import { AppBreadcrumb } from "#/components/app-breadcrumb"
import { SortableCards, type SortableCardDef } from "#/components/sortable-cards"
import { Button } from "#/components/ui/button"
import { Label } from "#/components/ui/label"
import { Switch } from "#/components/ui/switch"
import { mergeVisibleOrder, orderByKeys } from "#/lib/order"
import { usePreferences, useSavePreferences } from "#/lib/use-preferences"
import { useCanEditPeople } from "#/permissions/use-people-ability"
import { AddPersonDialog } from "./-dashboard/add-person-dialog"
import { CardsMenu } from "./-dashboard/cards-menu"
import { AnniversariesCard } from "./-dashboard/anniversaries-card"
import { BirthdaysCard } from "./-dashboard/birthdays-card"
import {
  anniversariesQuery,
  birthdaysQuery,
  recentPeopleQuery,
} from "./-dashboard/dashboard.queries"
import { RecentPeopleCard } from "./-dashboard/recent-people-card"
import { SearchCard } from "./-dashboard/search-card"
import { SkillSearchCard } from "./-dashboard/skill-search-card"

export const Route = createFileRoute("/people/")({
  loader: ({ context }) =>
    Promise.all([
      context.queryClient.query(recentPeopleQuery),
      context.queryClient.query(birthdaysQuery),
      context.queryClient.query(anniversariesQuery),
    ]),
  component: PeopleDashboardPage,
})

const layout = getRouteApi("/people")

function PeopleDashboardPage() {
  const user = layout.useLoaderData()
  const navigate = useNavigate()
  // The card order comes with the user's permissions, which the layout has already loaded.
  const { peopleDashboardOrder, peopleHiddenCards } = usePreferences(user.id)
  const savePreferences = useSavePreferences(user.id)
  const canEdit = useCanEditPeople(user.id)

  // Shown on the search card's title bar, used by the search itself.
  const [includeInactive, setIncludeInactive] = useState(false)
  const [includeInactiveSkills, setIncludeInactiveSkills] = useState(false)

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
    {
      key: "skills",
      title: "Skill search",
      description: "Find people by what they can do.",
      action: (
        <div className="flex items-center gap-2">
          <Switch
            id="people-skills-include-inactive"
            checked={includeInactiveSkills}
            onCheckedChange={setIncludeInactiveSkills}
          />
          <Label htmlFor="people-skills-include-inactive">Inactive</Label>
        </div>
      ),
      children: <SkillSearchCard includeInactive={includeInactiveSkills} />,
    },
    { key: "recent-people", title: "Recent people", children: <RecentPeopleCard /> },
    {
      key: "birthdays",
      title: "Birthdays",
      description: "The last 2 days and the next 30.",
      children: <BirthdaysCard />,
    },
    {
      key: "anniversaries",
      title: "Anniversaries",
      description: "The last 2 days and the next 30.",
      children: <AnniversariesCard />,
    },
  ]

  const hidden = peopleHiddenCards ?? []
  const order = peopleDashboardOrder ?? []
  const visibleCards = cards.filter((card) => !hidden.includes(card.key))

  // The new setting shows at once; if it cannot be saved it goes back and the user is told.
  const save = (patch: Parameters<typeof savePreferences>[0], failure: string) => {
    savePreferences(patch).catch(() => {
      toast.error(failure)
    })
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between gap-3">
        <AppBreadcrumb current="People Dashboard" />
        <div className="flex items-center gap-2">
          {canEdit && (
            <>
              <AddPersonDialog />
              {/* A button, not a link: the global link styles would make it look unlike its neighbour. */}
              <Button
                variant="outline"
                size="sm"
                onClick={() => void navigate({ to: "/people/list" })}
              >
                <UsersIcon className="text-primary" />
                View everyone
              </Button>
            </>
          )}
          <CardsMenu
            cards={orderByKeys(cards, order, (card) => card.key)}
            hidden={hidden}
            onToggle={(key, show) =>
              save(
                { peopleHiddenCards: show ? hidden.filter((k) => k !== key) : [...hidden, key] },
                "Your card choice could not be saved.",
              )
            }
          />
        </div>
      </div>
      {visibleCards.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          All the cards are hidden. Use the menu at the top right to show some.
        </p>
      ) : (
        <SortableCards
          id="people-dashboard-cards"
          cards={visibleCards}
          order={order}
          onOrderChange={(next) => {
            // Hidden cards keep their place in the saved order, so showing one again puts it back.
            const all = orderByKeys(cards, order, (card) => card.key).map((card) => card.key)
            save(
              { peopleDashboardOrder: mergeVisibleOrder(all, next) },
              "Your card order could not be saved.",
            )
          }}
        />
      )}
    </div>
  )
}
