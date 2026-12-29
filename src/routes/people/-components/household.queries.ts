import { queryOptions } from "@tanstack/react-query"

import { getHousehold } from "./household.fn"

/** One household and its people, for its edit page. */
export const householdQuery = (householdId: string) =>
  queryOptions({
    queryKey: ["people", "household", householdId],
    queryFn: () => getHousehold({ data: { householdId } }),
    staleTime: 30_000,
  })
