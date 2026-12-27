import { ChevronDownIcon, PencilIcon, PlusIcon, Trash2Icon, XIcon } from "lucide-react"
import { useId, type ReactNode } from "react"

import { SavingMark } from "#/components/spinner"
import { Badge } from "#/components/ui/badge"
import { Button } from "#/components/ui/button"
import { Card, CardContent, CardHeader } from "#/components/ui/card"
import type { RosterChange, Shown } from "#/lib/roster-changes"
import { isOnlyDefaultRole } from "#/lib/template-rules"
import { PersonAdder } from "./person-adder"
import { DeleteDialog, NameDialog } from "./template-dialogs"
import {
  addRole,
  addTemplatePerson,
  deleteRole,
  deleteTeam,
  removeTemplatePerson,
  updateRole,
  updateTeam,
  type getTemplate,
} from "./templates.fn"
import { tempId, useServingChange } from "./use-serving-change"

export type Team = Shown<NonNullable<Awaited<ReturnType<typeof getTemplate>>>["teams"][number]>

const counted = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

/** A template's team: its roles and the people in each. Its name folds the roles away. */
export function TeamCard({
  templateId,
  team,
  handle,
  open,
  onOpenChange,
}: {
  templateId: string
  team: Team
  /** What the card is dragged by. */
  handle?: ReactNode
  /** Whether the roles are shown. */
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const { run, apply } = useServingChange()
  // What is shown until the save is done, for this template.
  const meanwhile = (change: RosterChange) => ({ parentId: templateId, change })
  const rolesId = useId()
  const people = team.roles.flatMap((role) => role.people)
  const unnamed = isOnlyDefaultRole(team.roles)

  return (
    <Card className={team.saving ? "opacity-60" : undefined}>
      <CardHeader className="flex flex-wrap items-start gap-3">
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <h2 className="font-display font-semibold">
            <button
              type="button"
              aria-expanded={open}
              aria-controls={rolesId}
              onClick={() => onOpenChange(!open)}
              className="flex items-center gap-2 rounded-sm text-left outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
            >
              <ChevronDownIcon
                className={`size-4 shrink-0 transition-transform ${open ? "" : "-rotate-90"}`}
              />
              {team.name}
              {team.saving && <SavingMark />}
            </button>
          </h2>
          {team.description && <p className="text-sm text-muted-foreground">{team.description}</p>}
          {!open && (
            <p className="text-sm text-muted-foreground">
              {!unnamed && `${counted(team.roles.length, "role", "roles")}, `}
              {counted(new Set(people.map((p) => p.personId)).size, "person", "people")}
            </p>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-1">
          <NameDialog
            title="Edit team"
            closeAtOnce
            textLabel="Description"
            name={team.name}
            text={team.description ?? ""}
            onSave={({ name, text }) =>
              run(() => updateTeam({ data: { teamId: team.id, name, description: text } }), {
                failure: `${team.name} could not be changed`,
                roster: meanwhile({
                  type: "updateTeam",
                  teamId: team.id,
                  name,
                  description: text || null,
                }),
              })
            }
            trigger={
              <Button
                variant="ghost"
                size="icon"
                disabled={team.saving}
                aria-label={`Edit ${team.name}`}
              >
                <PencilIcon />
              </Button>
            }
          />
          <DeleteDialog
            title={`Delete ${team.name}?`}
            closeAtOnce
            onDelete={() =>
              run(() => deleteTeam({ data: { teamId: team.id } }), {
                failure: `${team.name} could not be deleted`,
                roster: meanwhile({ type: "deleteTeam", teamId: team.id }),
              })
            }
            trigger={
              <Button
                variant="ghost"
                size="icon"
                disabled={team.saving}
                aria-label={`Delete ${team.name}`}
              >
                <Trash2Icon />
              </Button>
            }
          >
            Its roles and the people in them are removed from this template.
          </DeleteDialog>
        </div>
        {handle}
      </CardHeader>
      <CardContent id={rolesId} hidden={!open} className="flex flex-col gap-3">
        {team.roles.length === 0 && <p className="text-sm text-muted-foreground">No roles yet.</p>}
        <ul className="flex flex-col divide-y">
          {team.roles.map((role) => (
            <li key={role.id} className="flex flex-col gap-2 py-3 first:pt-0">
              {!unnamed && (
                <div className="flex items-start gap-2">
                  <div className="flex min-w-0 flex-1 flex-col">
                    <h3 className="flex items-center gap-1.5 text-sm font-medium">
                      {role.name}
                      {role.saving && <SavingMark />}
                    </h3>
                    {role.description && (
                      <p className="text-sm text-muted-foreground">{role.description}</p>
                    )}
                  </div>
                  <NameDialog
                    title="Edit role"
                    closeAtOnce
                    textLabel="Description"
                    name={role.name}
                    text={role.description ?? ""}
                    onSave={({ name, text }) =>
                      run(
                        () =>
                          updateRole({
                            data: { roleId: role.id, name, description: text },
                          }),
                        {
                          failure: `${role.name} could not be changed`,
                          roster: meanwhile({
                            type: "updateRole",
                            roleId: role.id,
                            name,
                            description: text || null,
                          }),
                        },
                      )
                    }
                    trigger={
                      <Button
                        variant="ghost"
                        size="icon"
                        disabled={role.saving}
                        aria-label={`Edit ${role.name}`}
                      >
                        <PencilIcon />
                      </Button>
                    }
                  />
                  <DeleteDialog
                    title={`Delete ${role.name}?`}
                    closeAtOnce
                    onDelete={() =>
                      run(() => deleteRole({ data: { roleId: role.id } }), {
                        failure: `${role.name} could not be deleted`,
                        roster: meanwhile({ type: "deleteRole", roleId: role.id }),
                      })
                    }
                    trigger={
                      <Button
                        variant="ghost"
                        size="icon"
                        disabled={role.saving}
                        aria-label={`Delete ${role.name}`}
                      >
                        <Trash2Icon />
                      </Button>
                    }
                  >
                    The people in it are removed from this role.
                  </DeleteDialog>
                </div>
              )}
              <div className="flex flex-wrap items-center gap-2">
                {role.people.map((person) => (
                  <Badge
                    key={person.id}
                    variant="outline"
                    className={`gap-1.5 py-1 text-sm ${person.saving ? "opacity-60" : ""}`}
                  >
                    {person.name}
                    {person.isChild && <Badge variant="secondary">Child</Badge>}
                    {!person.isActive && <Badge variant="secondary">Inactive</Badge>}
                    {person.saving ? (
                      <SavingMark />
                    ) : (
                      <button
                        type="button"
                        aria-label={`Remove ${person.name} from ${unnamed ? team.name : role.name}`}
                        onClick={() =>
                          apply(() => removeTemplatePerson({ data: { assignmentId: person.id } }), {
                            failure: `${person.name} could not be removed`,
                            roster: meanwhile({
                              type: "removePerson",
                              assignmentId: person.id,
                            }),
                          })
                        }
                        className="rounded-sm outline-none hover:text-destructive focus-visible:ring-[3px] focus-visible:ring-ring/50"
                      >
                        <XIcon className="size-3.5" />
                      </button>
                    )}
                  </Badge>
                ))}
                {role.people.length === 0 && (
                  <span className="text-sm text-muted-foreground">No one yet</span>
                )}
                <PersonAdder
                  roleName={unnamed ? team.name : role.name}
                  held={role.people.map((p) => p.personId)}
                  disabled={role.saving}
                  onPick={(person) => {
                    const { personId } = person
                    apply(() => addTemplatePerson({ data: { roleId: role.id, personId } }), {
                      failure: `${person.name} could not be added`,
                      roster: meanwhile({
                        type: "addPerson",
                        roleId: role.id,
                        tempId: tempId(),
                        person,
                      }),
                    })
                  }}
                />
              </div>
            </li>
          ))}
        </ul>
        <NameDialog
          title={`New role in ${team.name}`}
          closeAtOnce
          textLabel="Description"
          onSave={({ name, text }) =>
            run(() => addRole({ data: { teamId: team.id, name, description: text } }), {
              failure: `${name} could not be added`,
              roster: meanwhile({
                type: "addRole",
                teamId: team.id,
                tempId: tempId(),
                name,
                description: text || null,
              }),
            })
          }
          trigger={
            <Button variant="outline" size="sm" className="self-start" disabled={team.saving}>
              <PlusIcon />
              Role
            </Button>
          }
        />
      </CardContent>
    </Card>
  )
}
