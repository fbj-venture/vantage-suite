import { queryOptions } from "@tanstack/react-query"

import { listPeople } from "./people-list.fn"

/** Everyone. Searching and filtering happen in the browser. */
export const peopleListQuery = queryOptions({
  queryKey: ["people", "list"],
  queryFn: () => listPeople(),
  staleTime: 30_000,
})
