import { ChevronDownIcon, PencilIcon, PlusIcon, Trash2Icon, XIcon } from "lucide-react"
import { useId, type ReactNode } from "react"

import { Badge } from "#/components/ui/badge"
import { Button } from "#/components/ui/button"
import { Card, CardContent, CardHeader } from "#/components/ui/card"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "#/components/ui/select"
import { PersonAdder } from "./person-adder"
import { DeleteDialog, NameDialog } from "./template-dialogs"
import {
  addRole,
  addTemplatePerson,
  deleteRole,
  deleteTeam,
  removeTemplatePerson,
  setTeamLeader,
  updateRole,
  updateTeam,
  type getTemplate,
} from "./templates.fn"
import { useTemplateChange } from "./use-template-change"

export type Team = NonNullable<Awaited<ReturnType<typeof getTemplate>>>["teams"][number]

const NO_LEADER = "none"

const counted = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

/** A template's team: its leader, its roles and the people in each. Its name folds the roles away. */
export function TeamCard({
  team,
  handle,
  open,
  onOpenChange,
}: {
  team: Team
  /** What the card is dragged by. */
  handle?: ReactNode
  /** Whether the roles are shown. */
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const { run, apply, busy } = useTemplateChange()
  const rolesId = useId()
  const people = team.roles.flatMap((role) => role.people)
  // Active adults in the team, each once. The present leader is always listed.
  const candidates = [
    ...new Map(
      people
        .filter((p) => (p.isActive && !p.isChild) || p.personId === team.leaderPersonId)
        .map((p) => [p.personId, p.name]),
    ),
  ]

  return (
    <Card>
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
            </button>
          </h2>
          {team.description && <p className="text-sm text-muted-foreground">{team.description}</p>}
          {!open && (
            <p className="text-sm text-muted-foreground">
              {counted(team.roles.length, "role", "roles")},{" "}
              {counted(new Set(people.map((p) => p.personId)).size, "person", "people")}
            </p>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-1">
          <Select
            value={team.leaderPersonId ?? NO_LEADER}
            disabled={busy}
            onValueChange={(value) =>
              apply(() =>
                setTeamLeader({
                  data: { teamId: team.id, personId: value === NO_LEADER ? null : value },
                }),
              )
            }
          >
            <SelectTrigger aria-label={`Leader of ${team.name}`}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={NO_LEADER}>No leader</SelectItem>
              {candidates.map(([personId, name]) => (
                <SelectItem key={personId} value={personId}>
                  Leader: {name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <NameDialog
            title="Edit team"
            textLabel="Description"
            name={team.name}
            text={team.description ?? ""}
            onSave={({ name, text }) =>
              run(() => updateTeam({ data: { teamId: team.id, name, description: text } }))
            }
            trigger={
              <Button variant="ghost" size="icon" aria-label={`Edit ${team.name}`}>
                <PencilIcon />
              </Button>
            }
          />
          <DeleteDialog
            title={`Delete ${team.name}?`}
            onDelete={() => run(() => deleteTeam({ data: { teamId: team.id } }))}
            trigger={
              <Button variant="ghost" size="icon" aria-label={`Delete ${team.name}`}>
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
              <div className="flex items-start gap-2">
                <div className="flex min-w-0 flex-1 flex-col">
                  <h3 className="text-sm font-medium">{role.name}</h3>
                  {role.description && (
                    <p className="text-sm text-muted-foreground">{role.description}</p>
                  )}
                </div>
                <NameDialog
                  title="Edit role"
                  textLabel="Description"
                  name={role.name}
                  text={role.description ?? ""}
                  onSave={({ name, text }) =>
                    run(() => updateRole({ data: { roleId: role.id, name, description: text } }))
                  }
                  trigger={
                    <Button variant="ghost" size="icon" aria-label={`Edit ${role.name}`}>
                      <PencilIcon />
                    </Button>
                  }
                />
                <DeleteDialog
                  title={`Delete ${role.name}?`}
                  onDelete={() => run(() => deleteRole({ data: { roleId: role.id } }))}
                  trigger={
                    <Button variant="ghost" size="icon" aria-label={`Delete ${role.name}`}>
                      <Trash2Icon />
                    </Button>
                  }
                >
                  The people in it are removed from this role.
                </DeleteDialog>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {role.people.map((person) => (
                  <Badge key={person.id} variant="outline" className="gap-1.5 py-1 text-sm">
                    {person.name}
                    {person.isChild && <Badge variant="secondary">Child</Badge>}
                    {!person.isActive && <Badge variant="secondary">Inactive</Badge>}
                    <button
                      type="button"
                      disabled={busy}
                      aria-label={`Remove ${person.name} from ${role.name}`}
                      onClick={() =>
                        apply(() => removeTemplatePerson({ data: { assignmentId: person.id } }))
                      }
                      className="rounded-sm outline-none hover:text-destructive focus-visible:ring-[3px] focus-visible:ring-ring/50"
                    >
                      <XIcon className="size-3.5" />
                    </button>
                  </Badge>
                ))}
                {role.people.length === 0 && (
                  <span className="text-sm text-muted-foreground">No one yet</span>
                )}
                <PersonAdder
                  roleName={role.name}
                  held={role.people.map((p) => p.personId)}
                  onPick={(personId) =>
                    apply(() => addTemplatePerson({ data: { roleId: role.id, personId } }))
                  }
                />
              </div>
            </li>
          ))}
        </ul>
        <NameDialog
          title={`New role in ${team.name}`}
          textLabel="Description"
          onSave={({ name, text }) =>
            run(() => addRole({ data: { teamId: team.id, name, description: text } }))
          }
          trigger={
            <Button variant="outline" size="sm" className="self-start">
              <PlusIcon />
              Role
            </Button>
          }
        />
      </CardContent>
    </Card>
  )
}
