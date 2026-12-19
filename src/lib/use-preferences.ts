import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query"
import { useCallback } from "react"

import {
  DEFAULT_TABLE_PAGE_SIZE,
  parsePreferences,
  type PreferencesPatch,
  type TablePageSize,
  type UserPreferences,
} from "#/lib/preferences"
import { updateMyPreferences } from "#/server/preferences"
import { myPermissionsQuery } from "#/server/permissions.queries"

/**
 * The signed-in user's preferences. They are stored in the same row as the app permissions, so
 * they arrive in the same query, are cached with it, and are loaded at sign-in along with it.
 */
export function usePreferences(userId: string): UserPreferences {
  const { data } = useSuspenseQuery(myPermissionsQuery(userId))
  return parsePreferences(data.preferences)
}

/**
 * Returns a function that saves a change to the user's preferences. The cached copy is updated
 * straight away so the screen responds at once, then replaced by what the server stored. If the
 * save fails, the cache goes back to how it was and the error is thrown for the caller to report.
 */
export function useSavePreferences(userId: string) {
  const queryClient = useQueryClient()

  return useCallback(
    async (patch: PreferencesPatch) => {
      const { queryKey } = myPermissionsQuery(userId)
      const before = queryClient.getQueryData(queryKey)

      queryClient.setQueryData(queryKey, (current) => {
        if (!current) return current
        const merged = { ...parsePreferences(current.preferences) }
        for (const [key, value] of Object.entries(patch)) {
          if (value === null) delete merged[key as keyof UserPreferences]
          else if (value !== undefined) Object.assign(merged, { [key]: value })
        }
        return { ...current, preferences: merged }
      })

      try {
        const saved = await updateMyPreferences({ data: patch })
        queryClient.setQueryData(queryKey, (current) =>
          current ? { ...current, preferences: saved } : current,
        )
      } catch (error) {
        queryClient.setQueryData(queryKey, before)
        throw error
      }
    },
    [queryClient, userId],
  )
}

/**
 * The "rows per page" for tables, shared by every table, and a function that changes and saves
 * it. Give a table's pagination the first as its starting size and call the second from its
 * "rows per page" select. A failed save is reported through `onError`; the table keeps the
 * size the user picked for this visit.
 */
export function useTablePageSize(userId: string, onError?: () => void) {
  const { tablePageSize } = usePreferences(userId)
  const savePreferences = useSavePreferences(userId)

  const setTablePageSize = useCallback(
    (size: TablePageSize) => {
      savePreferences({ tablePageSize: size }).catch(() => onError?.())
    },
    [savePreferences, onError],
  )

  return [tablePageSize ?? DEFAULT_TABLE_PAGE_SIZE, setTablePageSize] as const
}
