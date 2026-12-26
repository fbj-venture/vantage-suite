import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"

import { SkillPicker } from "./skill-picker"
import { SkillTags } from "./skill-tags"
import { addPersonSkills, removePersonSkill } from "./skills.fn"
import { personSkillsOptions, SKILLS_KEY } from "./skills.queries"

/**
 * A person's skills. Where they can be changed, each add and remove is saved at once. `editable`
 * says where that is: the edit page for anyone who may edit them, and the details view only on the
 * user's own record.
 */
export function PersonSkills({
  personId,
  editable,
}: {
  personId: string
  editable: "when-allowed" | "own-record"
}) {
  const queryClient = useQueryClient()
  const { data, isError } = useQuery(personSkillsOptions(personId))
  const settled = () => queryClient.invalidateQueries({ queryKey: SKILLS_KEY })

  const add = useMutation({
    mutationFn: (names: string[]) => addPersonSkills({ data: { personId, names } }),
    onError: () => toast.error("The skill could not be added."),
    onSettled: settled,
  })
  const remove = useMutation({
    mutationFn: (skillId: string) => removePersonSkill({ data: { personId, skillId } }),
    onError: () => toast.error("The skill could not be removed."),
    onSettled: settled,
  })

  if (isError) {
    return (
      <p role="alert" className="text-sm text-destructive">
        The skills could not be loaded.
      </p>
    )
  }
  if (!data) return <p className="text-sm text-muted-foreground">Loading…</p>

  const canChange = data.canEdit && (editable === "when-allowed" || data.isOwn)

  return (
    <div className="flex flex-col gap-3 py-1.5">
      {data.skills.length === 0 ? (
        <p className="text-sm text-muted-foreground">None</p>
      ) : (
        <SkillTags
          skills={data.skills}
          onRemove={canChange ? (skill) => remove.mutate(skill.id) : undefined}
          disabled={remove.isPending}
        />
      )}
      {canChange && (
        <SkillPicker
          label="Add a skill"
          placeholder="Add a skill"
          chosen={data.skills}
          onPick={(skill) => add.mutate([skill.name])}
          onAdd={(names) => add.mutate(names)}
        />
      )}
    </div>
  )
}
