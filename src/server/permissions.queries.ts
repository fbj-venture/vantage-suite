import { queryOptions } from "@tanstack/react-query"

import { getMyPermissions } from "./permissions"

/**
 * Keyed by user id so a different user signing in on the same client never reads
 * the previous user's cached permissions. Cached indefinitely: it never goes stale and is
 * never garbage collected, so refresh it explicitly with `invalidateQueries` when
 * permissions change.
 */
export const myPermissionsQuery = (userId: string) =>
  queryOptions({
    queryKey: ["permissions", userId],
    queryFn: () => getMyPermissions(),
    staleTime: Infinity,
    gcTime: Infinity,
  })
