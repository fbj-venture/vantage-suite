import { useMutation, useMutationState, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"

import type { OrderChange } from "#/lib/order-changes"
import type { RosterChange } from "#/lib/roster-changes"
import type { Result } from "#/server/templates.query"

export type ChangeOptions = {
  /** Said once it is saved. */
  success?: string
  /** What failed, said with the server's reason. */
  failure?: string
  /** How a template's or service's roster looks meanwhile; `parentId` is its id. */
  roster?: { parentId: string; change: RosterChange }
  /** The same for a service's order of service. */
  order?: { parentId: string; change: OrderChange }
}

type Variables = ChangeOptions & { change: () => Promise<Result> }

const KEY = ["serving", "change"]

let temporary = 0
/** An id for something shown before it is saved. */
export const tempId = () => `saving-${++temporary}`

/** A real id, chosen here. `randomUUID` is not used: it needs HTTPS, which a phone on the LAN lacks. */
export function newId() {
  const bytes = crypto.getRandomValues(new Uint8Array(16))
  bytes[6] = (bytes[6]! & 0x0f) | 0x40
  bytes[8] = (bytes[8]! & 0x3f) | 0x80
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("")
  return hex.replace(/^(.{8})(.{4})(.{4})(.{4})/, "$1-$2-$3-$4-")
}

/**
 * Runs a change in Serving and reloads what is shown. Changes are saved one at a time, in the order
 * made. `run` rejects with the server's message when the change is refused; `apply` is for one-click
 * changes, which always say so in a toast.
 */
export function useServingChange() {
  const queryClient = useQueryClient()
  // Callbacks here, unlike those given to `mutate`, still run if the component has gone.
  const mutation = useMutation({
    mutationKey: KEY,
    scope: { id: "serving-change" },
    mutationFn: async ({ change }: Variables) => {
      const result = await change()
      if (!result.ok) throw new Error(result.error)
      return result
    },
    onSuccess: (_result, { success }) => {
      if (success) toast.success(success)
    },
    onError: (error, { failure }) => {
      if (failure) toast.error(`${failure}. ${error.message}`)
    },
    // Waited for, so the change stays on screen until the saved data replaces it.
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["serving"] }),
  })

  return {
    run: (change: () => Promise<Result>, options: ChangeOptions = {}) =>
      mutation.mutateAsync({ ...options, change }),
    apply: (change: () => Promise<Result>, options: ChangeOptions = {}) =>
      mutation.mutate({ failure: "That could not be saved", ...options, change }),
    busy: mutation.isPending,
  }
}

/** The roster changes still being saved for one template or service, in the order made. */
export function usePendingRoster(parentId: string) {
  const pending = useMutationState({
    filters: { mutationKey: KEY, status: "pending" },
    select: (mutation) => (mutation.state.variables as Variables | undefined)?.roster,
  })
  return pending.flatMap((roster) => (roster?.parentId === parentId ? [roster.change] : []))
}

/** The same for several at once: the changes still being saved, by the id of each. */
export function usePendingRosters() {
  const pending = useMutationState({
    filters: { mutationKey: KEY, status: "pending" },
    select: (mutation) => (mutation.state.variables as Variables | undefined)?.roster,
  })
  return (parentId: string) =>
    pending.flatMap((roster) => (roster?.parentId === parentId ? [roster.change] : []))
}

/** The order of service changes still being saved for one service, in the order made. */
export function usePendingOrder(parentId: string) {
  const pending = useMutationState({
    filters: { mutationKey: KEY, status: "pending" },
    select: (mutation) => (mutation.state.variables as Variables | undefined)?.order,
  })
  return pending.flatMap((order) => (order?.parentId === parentId ? [order.change] : []))
}
