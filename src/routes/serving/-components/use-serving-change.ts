import { useMutation, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"

import type { Result } from "#/server/templates.query"

/**
 * Runs a change to the templates and reloads what is shown. `run` rejects with the server's message
 * when the change is refused. `apply` is for one-click changes: it shows the message as a toast.
 */
export function useTemplateChange() {
  const queryClient = useQueryClient()
  const mutation = useMutation({
    mutationFn: async (change: () => Promise<Result>) => {
      const result = await change()
      if (!result.ok) throw new Error(result.error)
      return result
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["serving"] }),
  })

  return {
    run: mutation.mutateAsync,
    apply: (change: () => Promise<Result>) =>
      mutation.mutate(change, {
        onError: (error) => toast.error(error.message || "That could not be saved."),
      }),
    busy: mutation.isPending,
  }
}
