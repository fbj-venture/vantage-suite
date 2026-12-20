import { queryOptions } from "@tanstack/react-query"

import { getPersonSummary } from "./person"

/** A person's table details, for the short details dialog. */
export const personSummaryQuery = (personId: string) =>
  queryOptions({
    queryKey: ["people", "person-summary", personId],
    queryFn: () => getPersonSummary({ data: { personId } }),
    staleTime: 30_000,
  })
