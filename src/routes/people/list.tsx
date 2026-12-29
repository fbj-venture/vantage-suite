import { useSuspenseQuery } from "@tanstack/react-query"
import { createFileRoute, getRouteApi } from "@tanstack/react-router"
import { useState } from "react"
import { toast } from "sonner"

import { AppBreadcrumb } from "#/components/app-breadcrumb"
import { Spinner } from "#/components/spinner"
import { saveNameStyle, useNameStyle } from "#/lib/name-style"
import { parseListSearch, type ListSearch } from "#/lib/people-list"
import type { TablePageSize } from "#/lib/preferences"
import { useTablePageSize } from "#/lib/use-preferences"
import { useCanEditPeople } from "#/permissions/use-people-ability"
import { PeopleTable } from "./-list/people-table"
import { peopleListQuery } from "./-list/people-list.queries"

export const Route = createFileRoute("/people/list")({
  validateSearch: parseListSearch,
  loader: ({ context }) => context.queryClient.query(peopleListQuery),
  pendingComponent: () => (
    <div className="flex justify-center py-10">
      <Spinner />
    </div>
  ),
  component: PeopleListPage,
})

const layout = getRouteApi("/people")

function PeopleListPage() {
  const user = layout.useLoaderData()
  const nameStyle = useNameStyle()
  const canEdit = useCanEditPeople(user.id)
  const search = Route.useSearch()
  const navigate = Route.useNavigate()
  const { data: people } = useSuspenseQuery(peopleListQuery)
  const [savedSize, saveSize] = useTablePageSize(user.id, () =>
    toast.error("Your rows-per-page choice could not be saved."),
  )
  // The choice stands for this visit even if it could not be saved.
  const [chosenSize, setChosenSize] = useState<TablePageSize>()

  // Replaced, not pushed: each key typed would otherwise be a step back.
  const change = (next: ListSearch) =>
    void navigate({
      search: (current) => parseListSearch({ ...current, ...next }),
      replace: true,
      resetScroll: false,
    })

  return (
    <div className="flex flex-col gap-4">
      <AppBreadcrumb parent="/people" current="People" />
      <h1 className="font-display text-2xl font-bold">People</h1>
      <PeopleTable
        people={people}
        search={search}
        nameStyle={nameStyle}
        onNameStyle={saveNameStyle}
        canEdit={canEdit}
        pageSize={chosenSize ?? savedSize}
        onChange={change}
        onPageSize={(size) => {
          setChosenSize(size)
          saveSize(size)
          change({ page: undefined })
        }}
      />
    </div>
  )
}
