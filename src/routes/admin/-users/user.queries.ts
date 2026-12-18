import { queryOptions } from "@tanstack/react-query"

import { getUser } from "./user.fn"

/** One user's full record, keyed by id. Short stale time: this is an admin view of live data. */
export const adminUserQuery = (userId: string) =>
  queryOptions({
    queryKey: ["admin", "user", userId],
    queryFn: () => getUser({ data: { userId } }),
    staleTime: 10_000,
  })
