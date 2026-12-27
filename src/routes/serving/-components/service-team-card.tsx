import {
  ChevronDownIcon,
  PencilIcon,
  PlusIcon,
  Trash2Icon,
  TriangleAlertIcon,
  XIcon,
} from "lucide-react"
import { useId, useState, type ReactNode } from "react"
import { toast } from "sonner"

import { SavingMark } from "#/components/spinner"
import { Badge } from "#/components/ui/badge"
import { Button } from "#/components/ui/button"
import { Card, CardContent, CardHeader } from "#/components/ui/card"
import { Popover, PopoverContent, PopoverTrigger } from "#/components/ui/popover"
import { clashWarnings } from "#/lib/service-rules"
import type { RosterChange, Shown } from "#/lib/roster-changes"
import { isDefaultRole, isOnlyDefaultRole } from "#/lib/template-rules"
import {
  addServicePerson,
  addServiceRole,
  deleteServiceRole,
  deleteServiceTeam,
  removeServicePerson,
  updateServiceRole,
  updateServiceTeam,
  type getServiceDetail,
} from "./service-detail.fn"
import { ServicePersonAdder } from "./service-person-adder"
import { DeleteDialog, NameDialog } from "./template-dialogs"
import { tempId, useServingChange } from "./use-serving-change"

type Service = NonNullable<Awaited<ReturnType<typeof getServiceDetail>>>

const WARNING_COLOUR = "text-amber-700 dark:text-amber-400"

const uncapitalised = (text: string) => text.charAt(0).toLowerCase() + text.slice(1)

/** A warning sign in a person's badge, which says why when hovered over or pressed. */
function WarningIcon({ name, warnings }: { name: string; warnings: string[] }) {
  const text = warnings.join(". ")

  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          title={text}
          aria-label={`Warning for ${name}: ${text}`}
          className={`-m-1.5 rounded-sm p-1.5 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 ${WARNING_COLOUR}`}
        >
          <TriangleAlertIcon className="size-3.5" />
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-auto max-w-72 text-sm">
        <ul className="flex flex-col gap-1">
          {warnings.map((warning) => (
            <li key={warning}>{warning}</li>
          ))}
        </ul>
      </PopoverContent>
    </Popover>
  )
}

/** One team of a service: its roles and who is serving in each. Its name folds the roles away. */
export function ServiceTeamCard({
  service,
  team,
  open,
  onOpenChange,
  actions,
}: {
  /** Shown at the right of the team's name. */
  actions?: ReactNode
  service: Service
  team: Shown<Service["teams"][number]>
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const { run, apply } = useServingChange()
  // What is shown until the save is done, for this service.
  const meanwhile = (change: RosterChange) => ({ parentId: service.id, change })
  const rolesId = useId()
  const unnamed = isOnlyDefaultRole(team.roles)
  const { canEdit } = service
  // The roles that people are being added to. Their warnings are written out until Done.
  const [adding, setAdding] = useState<ReadonlySet<string>>(new Set())
  const setAddingTo = (roleId: string, on: boolean) =>
    setAdding((now) => {
      const next = new Set(now)
      if (on) next.add(roleId)
      else next.delete(roleId)
      return next
    })

  return (
    <Card
      className={`${
        canEdit ? "gap-1 py-2" : "gap-0 rounded-none border-0 bg-transparent py-2 shadow-none"
      } ${team.saving ? "opacity-60" : ""}`}
    >
      <CardHeader className={`flex items-center gap-2 ${canEdit ? "px-3 sm:px-4" : "px-0"}`}>
        <div className="flex min-w-0 flex-1 flex-col break-words">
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
          {canEdit && team.description && (
            <p className="text-sm text-muted-foreground">{team.description}</p>
          )}
        </div>
        {actions}
        {canEdit && (
          <div className="flex items-center gap-1">
            <NameDialog
              title="Edit team"
              closeAtOnce
              textLabel="Description"
              name={team.name}
              text={team.description ?? ""}
              onSave={({ name, text }) =>
                run(
                  () => updateServiceTeam({ data: { teamId: team.id, name, description: text } }),
                  {
                    failure: `${team.name} could not be changed`,
                    roster: meanwhile({
                      type: "updateTeam",
                      teamId: team.id,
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
                run(() => deleteServiceTeam({ data: { teamId: team.id } }), {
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
              Its roles and who is serving in them are removed from this service only.
            </DeleteDialog>
          </div>
        )}
      </CardHeader>
      <CardContent
        id={rolesId}
        hidden={!open}
        className={`flex flex-col gap-2 ${canEdit ? "px-3 sm:px-4" : "pr-0 pl-10"}`}
      >
        {team.roles.length === 0 && <p className="text-sm text-muted-foreground">No roles yet.</p>}
        <ul className={`flex flex-col ${canEdit ? "divide-y" : ""}`}>
          {team.roles.map((role) => {
            const roleName = unnamed ? team.name : role.name
            const warned = role.people.map((person) => ({
              ...person,
              warnings: clashWarnings(service.teams, person.personId, person.id, service.elsewhere),
            }))
            const writtenOut = adding.has(role.id)
            return (
              <li key={role.id} className={`flex flex-col ${canEdit ? "gap-1 py-1.5" : "py-0.5"}`}>
                {!(unnamed && isDefaultRole(role)) && (
                  <div className="flex items-start gap-2">
                    <div className="flex min-w-0 flex-1 flex-col">
                      <h3 className="flex items-center gap-1.5 text-sm font-medium">
                        {role.name}
                        {role.saving && <SavingMark />}
                      </h3>
                      {canEdit && role.description && (
                        <p className="text-sm text-muted-foreground">{role.description}</p>
                      )}
                    </div>
                    {canEdit && (
                      <>
                        <NameDialog
                          title="Edit role"
                          closeAtOnce
                          textLabel="Description"
                          name={role.name}
                          text={role.description ?? ""}
                          onSave={({ name, text }) =>
                            run(
                              () =>
                                updateServiceRole({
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
                            run(() => deleteServiceRole({ data: { roleId: role.id } }), {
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
                          Who is serving in it is removed from this service only.
                        </DeleteDialog>
                      </>
                    )}
                  </div>
                )}
                <div
                  className={`flex flex-wrap items-center gap-x-2 gap-y-1 ${
                    canEdit || (unnamed && isDefaultRole(role)) ? "" : "pl-4"
                  }`}
                >
                  {/* Read-only, names are a plain list; with editing, each can be removed. */}
                  {!canEdit && warned.length > 0 && (
                    <p className="text-sm break-words">
                      {warned.map((person, index) => (
                        <span key={person.id}>
                          {person.name}
                          {person.isChild && " (child)"}
                          {!person.isActive && " (inactive)"}
                          {person.warnings.length > 0 && (
                            <span className="ml-1 inline-block align-middle">
                              <WarningIcon name={person.name} warnings={person.warnings} />
                            </span>
                          )}
                          {index < warned.length - 1 && ", "}
                        </span>
                      ))}
                    </p>
                  )}
                  {canEdit &&
                    warned.map((person) => (
                      <Badge
                        key={person.id}
                        variant="outline"
                        className={`gap-1.5 py-1 text-sm ${person.saving ? "opacity-60" : ""}`}
                      >
                        {person.name}
                        {person.isChild && <Badge variant="secondary">Child</Badge>}
                        {!person.isActive && <Badge variant="secondary">Inactive</Badge>}
                        {!writtenOut && person.warnings.length > 0 && (
                          <WarningIcon name={person.name} warnings={person.warnings} />
                        )}
                        {canEdit && person.saving && <SavingMark />}
                        {canEdit && !person.saving && (
                          <button
                            type="button"
                            aria-label={`Remove ${person.name} from ${roleName}`}
                            onClick={() =>
                              apply(
                                () => removeServicePerson({ data: { assignmentId: person.id } }),
                                {
                                  failure: `${person.name} could not be removed`,
                                  roster: meanwhile({
                                    type: "removePerson",
                                    assignmentId: person.id,
                                  }),
                                },
                              )
                            }
                            className="-m-1.5 rounded-sm p-1.5 outline-none hover:text-destructive focus-visible:ring-[3px] focus-visible:ring-ring/50"
                          >
                            <XIcon className="size-3.5" />
                          </button>
                        )}
                      </Badge>
                    ))}
                  {role.people.length === 0 && (
                    <span className="text-sm text-muted-foreground">No one yet</span>
                  )}
                  {canEdit && (
                    <ServicePersonAdder
                      roleName={roleName}
                      open={writtenOut}
                      onOpenChange={(on) => setAddingTo(role.id, on)}
                      pool={role.pool}
                      held={role.people.map((p) => p.personId)}
                      disabled={role.saving}
                      onPick={(person) => {
                        const { personId } = person
                        // Said at once; the new assignment is none of theirs yet, so all others show.
                        const clashes = clashWarnings(
                          service.teams,
                          personId,
                          "",
                          service.elsewhere,
                        )
                        if (clashes.length > 0) toast.warning(clashes.join(". "))
                        apply(() => addServicePerson({ data: { roleId: role.id, personId } }), {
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
                  )}
                </div>
                {writtenOut && warned.some((person) => person.warnings.length > 0) && (
                  <ul className={`flex flex-col gap-1 text-sm ${WARNING_COLOUR}`}>
                    {warned.flatMap((person) =>
                      person.warnings.map((warning) => (
                        <li key={`${person.id} ${warning}`} className="flex items-start gap-1.5">
                          <TriangleAlertIcon className="mt-0.5 size-3.5 shrink-0" />
                          <span>
                            {person.name}: {uncapitalised(warning)}
                          </span>
                        </li>
                      )),
                    )}
                  </ul>
                )}
              </li>
            )
          })}
        </ul>
        {canEdit && (
          <NameDialog
            title={`New role in ${team.name}`}
            closeAtOnce
            textLabel="Description"
            onSave={({ name, text }) =>
              run(() => addServiceRole({ data: { teamId: team.id, name, description: text } }), {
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
        )}
      </CardContent>
    </Card>
  )
}
