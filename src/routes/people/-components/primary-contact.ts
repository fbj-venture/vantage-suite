import { mutationOptions, type QueryClient } from "@tanstack/react-query"
import { toast } from "sonner"

import { setPrimaryContact } from "./household.fn"
import { householdQuery } from "./household.queries"

/**
 * Saving a household's primary contact. The screen changes at once, and goes back if the save
 * fails.
 */
export const primaryContactMutation = (queryClient: QueryClient, householdId: string) => {
  const { queryKey } = householdQuery(householdId)
  return mutationOptions({
    mutationFn: (personId: string) => setPrimaryContact({ data: { householdId, personId } }),
    // One at a time, so that quick picks are saved in the order they were made.
    scope: { id: `primary-contact ${householdId}` },
    onMutate: async (personId: string) => {
      // A fetch already on its way would bring the old contact back.
      await queryClient.cancelQueries({ queryKey })
      const before = queryClient.getQueryData(queryKey)
      queryClient.setQueryData(queryKey, (home) => home && { ...home, primaryContactId: personId })
      return { before }
    },
    onError: (_error, _personId, context) => {
      queryClient.setQueryData(queryKey, context?.before)
      toast.error("The primary contact could not be saved. Please try again.")
    },
    // Whatever happened, read again what is stored; the list and people's pages show it too.
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["people"] }),
  })
}
