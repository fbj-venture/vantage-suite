import { queryOptions } from "@tanstack/react-query"

import { listAnniversaries } from "./anniversaries.fn"
import { searchHouseholds } from "../-components/person-edit.fn"
import { listBirthdays } from "./birthdays.fn"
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

/** Birthdays in the next 30 days. Today's date is read on the server; a minute's cache is plenty. */
export const birthdaysQuery = queryOptions({
  queryKey: ["people", "birthdays"],
  queryFn: () => listBirthdays(),
  staleTime: 60_000,
})

/** Anniversaries in the last 2 and next 30 days. Today's date is read on the server. */
export const anniversariesQuery = queryOptions({
  queryKey: ["people", "anniversaries"],
  queryFn: () => listAnniversaries(),
  staleTime: 60_000,
})

/** Households whose name matches the search, for the edit dialog. */
export const householdSearchQuery = (query: string) =>
  queryOptions({
    queryKey: ["people", "household-search", query],
    queryFn: () => searchHouseholds({ data: { query } }),
    staleTime: 30_000,
  })
