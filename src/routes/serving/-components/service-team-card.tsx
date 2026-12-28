import { ChevronDownIcon, PencilIcon, PlusIcon, Trash2Icon } from "lucide-react"
import { useId, useState, type ReactNode } from "react"

import { SavingMark } from "#/components/spinner"
import { Button } from "#/components/ui/button"
import { Card, CardContent, CardHeader } from "#/components/ui/card"
import type { RosterChange, Shown } from "#/lib/roster-changes"
import { isDefaultRole, isOnlyDefaultRole } from "#/lib/template-rules"
import { RolePeople } from "./role-people"
import {
  addServiceRole,
  deleteServiceRole,
  deleteServiceTeam,
  updateServiceRole,
  updateServiceTeam,
  type getServiceDetail,
} from "./service-detail.fn"
import { DeleteDialog, NameDialog } from "./template-dialogs"
import { tempId, useServingChange } from "./use-serving-change"

type Service = NonNullable<Awaited<ReturnType<typeof getServiceDetail>>>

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
  const { run } = useServingChange()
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
                <RolePeople
                  service={service}
                  role={role}
                  roleName={roleName}
                  unnamed={unnamed}
                  writtenOut={adding.has(role.id)}
                  onWrittenOutChange={(on) => setAddingTo(role.id, on)}
                />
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
