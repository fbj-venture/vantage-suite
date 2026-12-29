import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query"
import { XIcon } from "lucide-react"
import { toast } from "sonner"

import { PersonThumbnail } from "../-components/person-thumbnail"
import { Badge } from "#/components/ui/badge"
import { Button } from "#/components/ui/button"
import { getRouteApi, useNavigate } from "@tanstack/react-router"

import { useCanEditPeople } from "#/permissions/use-people-ability"
import { EditPersonButton } from "./edit-person-button"
import { useRecordSelected } from "./use-record-selected"
import { recentPeopleQuery } from "./dashboard.queries"
import { RecentLimitCombobox } from "./recent-limit-combobox"
import { clearRecentPeople, removeRecentPerson } from "./recent-people.fn"

const layout = getRouteApi("/people")

/** The people the user last selected from their search results. */
export function RecentPeopleCard() {
  const user = layout.useLoaderData()
  const queryClient = useQueryClient()
  const canEdit = useCanEditPeople(user.id)
  const { data: people } = useSuspenseQuery(recentPeopleQuery)
  const navigate = useNavigate()
  const select = useRecordSelected()
  const showDetails = (personId: string) =>
    void navigate({ to: "/people/$personId", params: { personId }, search: { from: "dashboard" } })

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
                onClick={() => showDetails(person.id)}
                className="flex min-w-0 flex-1 items-center gap-3 px-3 py-2 text-left text-sm hover:bg-accent"
              >
                {/* Square-shouldered icon for people; the round one is kept for system users. */}
                <PersonThumbnail thumbnail={person.photoThumbnail} />
                <span className="min-w-0 flex-1 truncate">{person.name}</span>
                {!person.isActive && <Badge variant="secondary">Inactive</Badge>}
              </button>
              {canEdit && (
                <EditPersonButton personId={person.id} name={person.name} onSelect={select} />
              )}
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
    </div>
  )
}
