import { queryOptions } from "@tanstack/react-query"

import { listUsers } from "./users.fn"

/** All users. Fetched once; sorting, search and paging happen in the browser. */
export const adminUsersQuery = queryOptions({
  queryKey: ["admin", "users"],
  queryFn: () => listUsers(),
  staleTime: 30_000,
})
