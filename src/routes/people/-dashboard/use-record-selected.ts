import { useMutation, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"

import { recentPeopleQuery } from "./dashboard.queries"
import { recordSelectedPerson } from "./recent-people.fn"

/** Adds a chosen person to the recent people list, or moves them to its top. */
export function useRecordSelected() {
  const queryClient = useQueryClient()
  const { mutate } = useMutation({
    mutationFn: (personId: string) => recordSelectedPerson({ data: { personId } }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: recentPeopleQuery.queryKey }),
    onError: () => toast.error("That could not be saved to your recent people."),
  })
  return mutate
}
