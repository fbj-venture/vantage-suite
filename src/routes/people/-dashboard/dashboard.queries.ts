import { queryOptions } from "@tanstack/react-query"

import { listRecentPeople } from "./recent-people.fn"
import { searchPeople } from "./search.fn"

/** The people the user last selected. Refetched after selecting, removing or clearing one. */
export const recentPeopleQuery = queryOptions({
  queryKey: ["people", "recent"],
  queryFn: () => listRecentPeople(),
  staleTime: 30_000,
})

/** People matching a search. */
export const searchPeopleQuery = (query: string, includeInactive: boolean) =>
  queryOptions({
    queryKey: ["people", "search", query, includeInactive],
    queryFn: () => searchPeople({ data: { query, includeInactive } }),
    staleTime: 30_000,
  })
