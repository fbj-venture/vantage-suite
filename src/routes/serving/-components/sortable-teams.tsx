import { useQueryClient } from "@tanstack/react-query"

import { SavingMark } from "#/components/spinner"
import { SortableStack } from "./sortable-stack"
import { TeamCard, type Team } from "./team-card"
import { reorderTeams } from "./templates.fn"
import { templateOptions } from "./templates.queries"
import { useServingChange } from "./use-serving-change"

/** A template's team cards, which can be dragged into another order. */
export function SortableTeams({
  templateId,
  teams,
  closed,
  onClosedChange,
}: {
  templateId: string
  teams: Team[]
  /** The ids of the teams whose roles are folded away. */
  closed: ReadonlySet<string>
  onClosedChange: (closed: ReadonlySet<string>) => void
}) {
  const queryClient = useQueryClient()
  const { apply, busy: reordering } = useServingChange()

  function setOpen(teamId: string, open: boolean) {
    const next = new Set(closed)
    if (open) next.delete(teamId)
    else next.add(teamId)
    onClosedChange(next)
  }

  function reorder(moved: Team[]) {
    // Shown in the new order at once; reloading after the save puts it back if that fails.
    queryClient.setQueryData(templateOptions(templateId).queryKey, (old) =>
      old ? { ...old, teams: moved } : old,
    )
    apply(() => reorderTeams({ data: { templateId, teamIds: moved.map((team) => team.id) } }), {
      failure: "The teams could not be reordered",
    })
  }

  // Not while any is still being saved, as it has no lasting id yet.
  const unsaved = teams.some((team) => team.saving)

  return (
    <SortableStack
      id="template-teams"
      items={teams}
      nameOf={(team) => team.name}
      onReorder={reorder}
    >
      {(team, handle) => (
        <TeamCard
          templateId={templateId}
          team={team}
          handle={reordering ? <SavingMark /> : unsaved ? null : handle}
          open={!closed.has(team.id)}
          onOpenChange={(open) => setOpen(team.id, open)}
        />
      )}
    </SortableStack>
  )
}
