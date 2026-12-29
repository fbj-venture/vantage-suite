import { useQuery } from "@tanstack/react-query"
import { getRouteApi, useNavigate } from "@tanstack/react-router"
import { useState } from "react"

import { PersonThumbnail } from "../-components/person-thumbnail"
import { Badge } from "#/components/ui/badge"
import { SKILL_BATCH_LIMIT, SKILL_SEARCH_LIMIT } from "#/lib/skill-text"
import { useCanEditPeople } from "#/permissions/use-people-ability"
import { SkillPicker, type Skill } from "../-components/skill-picker"
import { SkillTags } from "../-components/skill-tags"
import { skillSearchOptions } from "../-components/skills.queries"
import { EditPersonButton } from "./edit-person-button"
import { useRecordSelected } from "./use-record-selected"

const layout = getRouteApi("/people")

/**
 * Find people by skill. Several skills can be picked: anyone with any of them is listed, those with
 * the most first. Children are never listed, and inactive people only with `includeInactive` (the
 * switch on the card's title bar).
 */
export function SkillSearchCard({ includeInactive }: { includeInactive: boolean }) {
  const navigate = useNavigate()
  const user = layout.useLoaderData()
  const canEdit = useCanEditPeople(user.id)
  const [chosen, setChosen] = useState<Skill[]>([])

  const { data: results, isError } = useQuery({
    ...skillSearchOptions(
      chosen.map((skill) => skill.id),
      includeInactive,
    ),
    enabled: chosen.length > 0,
  })

  const select = useRecordSelected()

  return (
    <div className="flex flex-col gap-3">
      <SkillPicker
        label="Search people by skill"
        placeholder="Search by skill"
        chosen={chosen}
        onPick={(skill) =>
          setChosen((all) => (all.length < SKILL_BATCH_LIMIT ? [...all, skill] : all))
        }
      />
      {chosen.length > 0 && (
        <SkillTags
          skills={chosen}
          onRemove={(skill) => setChosen((all) => all.filter((one) => one.id !== skill.id))}
        />
      )}

      {chosen.length === 0 ? null : isError ? (
        <p role="alert" className="text-sm text-destructive">
          The search could not be run.
        </p>
      ) : results === undefined ? (
        <p className="text-sm text-muted-foreground">Searching…</p>
      ) : results.length === 0 ? (
        <p className="text-sm text-muted-foreground">No one has these skills.</p>
      ) : (
        <ul className="flex flex-col divide-y rounded-md border">
          {results.map((person) => (
            <li key={person.id} className="flex items-center">
              <button
                type="button"
                onClick={() => {
                  select(person.id)
                  void navigate({
                    to: "/people/$personId",
                    params: { personId: person.id },
                    search: { from: "dashboard" },
                  })
                }}
                className="flex min-w-0 flex-1 items-center gap-3 px-3 py-2 text-left text-sm outline-none hover:bg-accent focus-visible:bg-accent"
              >
                <PersonThumbnail thumbnail={person.photoThumbnail} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate">{person.name}</span>
                  <span className="block truncate text-muted-foreground">
                    {person.skills.join(", ")}
                  </span>
                </span>
                {!person.isActive && <Badge variant="secondary">Inactive</Badge>}
              </button>
              {canEdit && (
                <EditPersonButton personId={person.id} name={person.name} onSelect={select} />
              )}
            </li>
          ))}
        </ul>
      )}
      {results?.length === SKILL_SEARCH_LIMIT && (
        <p className="text-sm text-muted-foreground">Showing the first {SKILL_SEARCH_LIMIT}.</p>
      )}
    </div>
  )
}
