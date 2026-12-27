import { useQuery } from "@tanstack/react-query"

import { scheduleText } from "#/lib/service-dates"
import { isDefaultRole, isOnlyDefaultRole } from "#/lib/template-rules"
import { templateOptions } from "./templates.queries"

// A light shade of the Serving colour, lighter still against the dark theme's background.
const TEAM_COLOUR =
  "text-[color-mix(in_oklab,var(--serving-app)_75%,white)] dark:text-[color-mix(in_oklab,var(--serving-app)_60%,white)]"

/** A template's schedule, notes, teams, roles and people, for reading only. */
export function TemplateDetails({ templateId }: { templateId: string }) {
  const { data: template, isError } = useQuery(templateOptions(templateId))

  if (isError) {
    return (
      <p role="alert" className="text-sm text-destructive">
        The template could not be loaded.
      </p>
    )
  }
  if (template === null) {
    return <p className="text-sm text-muted-foreground">This template no longer exists.</p>
  }
  if (!template) return <p className="text-sm text-muted-foreground">Loading…</p>

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <p className="text-sm font-medium">{scheduleText(template)}</p>
        {template.notes && (
          <p className="whitespace-pre-line text-sm text-muted-foreground">{template.notes}</p>
        )}
      </div>
      {template.teams.length === 0 && (
        <p className="text-sm text-muted-foreground">No teams yet.</p>
      )}
      {template.teams.map((team) => {
        // A Default role is never named. Beside other roles, it is left out when no one is in it.
        const only = isOnlyDefaultRole(team.roles)
        const roles = team.roles.filter(
          (role) => only || !isDefaultRole(role) || role.people.length > 0,
        )
        return (
          <section key={team.id} className="flex flex-col gap-2">
            <div>
              <h2 className={`font-display font-semibold ${TEAM_COLOUR}`}>{team.name}</h2>
              {team.description && (
                <p className="text-sm text-muted-foreground">{team.description}</p>
              )}
            </div>
            {team.roles.length === 0 && (
              <p className="text-sm text-muted-foreground">No roles yet.</p>
            )}
            <ul className="flex flex-col gap-2 border-l pl-3">
              {roles.map((role) => (
                <li key={role.id} className="flex flex-col gap-1">
                  {!isDefaultRole(role) && (
                    <div>
                      <h3 className="text-sm font-medium text-gray-500">{role.name}</h3>
                      {role.description && (
                        <p className="text-sm text-muted-foreground">{role.description}</p>
                      )}
                    </div>
                  )}
                  {role.people.length === 0 ? (
                    <p className="text-sm text-muted-foreground">No one yet</p>
                  ) : (
                    <p className="text-sm">
                      {role.people
                        .map(
                          (person) =>
                            person.name +
                            (person.isChild ? " (child)" : "") +
                            (person.isActive ? "" : " (inactive)"),
                        )
                        .join(", ")}
                    </p>
                  )}
                </li>
              ))}
            </ul>
          </section>
        )
      })}
    </div>
  )
}
