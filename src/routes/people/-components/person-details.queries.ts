import { queryOptions } from "@tanstack/react-query"

import { getPersonDetails } from "./person-details.fn"

/** Everything about one person, for the full details dialog. */
export const personDetailsQuery = (personId: string) =>
  queryOptions({
    queryKey: ["people", "person-details", personId],
    queryFn: () => getPersonDetails({ data: { personId } }),
    staleTime: 30_000,
  })
