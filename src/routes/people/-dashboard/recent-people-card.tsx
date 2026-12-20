import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query"
import { UserIcon, XIcon } from "lucide-react"
import { useState } from "react"
import { toast } from "sonner"

import { Badge } from "#/components/ui/badge"
import { Button } from "#/components/ui/button"
import { getRouteApi } from "@tanstack/react-router"

import { useCanEditPeople } from "#/permissions/use-people-ability"
import { EditPersonButton } from "./edit-person-button"
import { recentPeopleQuery } from "./dashboard.queries"
import { PersonDialog } from "./person-dialog"
import { RecentLimitCombobox } from "./recent-limit-combobox"
import { clearRecentPeople, removeRecentPerson } from "./recent-people.fn"

const layout = getRouteApi("/people")

/** The people the user last selected from their search results. */
export function RecentPeopleCard() {
  const user = layout.useLoaderData()
  const queryClient = useQueryClient()
  const canEdit = useCanEditPeople(user.id)
  const { data: people } = useSuspenseQuery(recentPeopleQuery)
  // The person whose full details are open, if any. One dialog serves every row.
  const [detailsFor, setDetailsFor] = useState<string | null>(null)

  const refresh = () => queryClient.invalidateQueries({ queryKey: recentPeopleQuery.queryKey })
  const failed = () => toast.error("That could not be saved. Please try again.")

  const remove = useMutation({
    mutationFn: (personId: string) => removeRecentPerson({ data: { personId } }),
    onSuccess: refresh,
    onError: failed,
  })
  const clear = useMutation({
    mutationFn: () => clearRecentPeople(),
    onSuccess: refresh,
    onError: failed,
  })

  return (
    <div className="flex flex-col gap-3">
      {people.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          People you pick from the search results will appear here.
        </p>
      ) : (
        <ul className="flex flex-col divide-y rounded-md border">
          {people.map((person) => (
            <li key={person.id} className="flex items-center">
              {/* Opens the full details; the remove button beside it is separate. */}
              <button
                type="button"
                onClick={() => setDetailsFor(person.id)}
                className="flex min-w-0 flex-1 items-center gap-3 px-3 py-2 text-left text-sm hover:bg-accent"
              >
                {/* Square-shouldered icon for people; the round one is kept for system users. */}
                <UserIcon className="size-4 shrink-0 text-app-people" />
                <span className="min-w-0 flex-1 truncate">{person.name}</span>
                {!person.isActive && <Badge variant="secondary">Inactive</Badge>}
              </button>
              {canEdit && <EditPersonButton personId={person.id} name={person.name} />}
              <Button
                variant="ghost"
                size="icon"
                aria-label={`Remove ${person.name} from recent people`}
                onClick={() => remove.mutate(person.id)}
              >
                <XIcon />
              </Button>
            </li>
          ))}
        </ul>
      )}
      {/* Clear on the left, the limit at the bottom right. */}
      <div className="flex flex-wrap items-center gap-3">
        {people.length > 0 && (
          <Button variant="outline" size="sm" onClick={() => clear.mutate()}>
            Clear
          </Button>
        )}
        <div className="ml-auto">
          <RecentLimitCombobox userId={user.id} />
        </div>
      </div>
      {detailsFor && (
        <PersonDialog
          personId={detailsFor}
          open
          onOpenChange={(open) => {
            if (!open) setDetailsFor(null)
          }}
        />
      )}
    </div>
  )
}
