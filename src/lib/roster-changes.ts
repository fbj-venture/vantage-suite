/**
 * How a roster will look once changes still being saved are in. Used to show them at once: the
 * saved teams stay as they are, and these are laid over them until the save finishes. A change that
 * fails simply stops being laid over. Each must be safe to apply to data that already has it.
 */
import { DEFAULT_ROLE_NAME } from "./template-rules"

export type NewPerson = { personId: string; name: string; isChild: boolean }

type Named = { name: string; description: string | null }

export type RosterChange =
  | { type: "addPerson"; roleId: string; tempId: string; person: NewPerson }
  | { type: "removePerson"; assignmentId: string }
  | ({ type: "addTeam"; tempId: string } & Named)
  | ({ type: "updateTeam"; teamId: string } & Named)
  | { type: "deleteTeam"; teamId: string }
  | ({ type: "addRole"; teamId: string; tempId: string } & Named)
  | ({ type: "updateRole"; roleId: string } & Named)
  | { type: "deleteRole"; roleId: string }

type Person = NewPerson & { id: string; isActive: boolean; saving?: boolean }
type Role = Named & { id: string; people: Person[]; saving?: boolean }
type Team = Named & { id: string; roles: Role[]; saving?: boolean }

const sameName = (a: string, b: string) => a.toLowerCase() === b.toLowerCase()

/** A role not yet saved. `pool` is for service roles, which have nobody to offer yet. */
const newRole = (id: string, { name, description }: Named) => ({
  id,
  name,
  description,
  people: [],
  pool: [],
  saving: true,
})

function applyChange(teams: Team[], change: RosterChange): Team[] {
  const roles = (change: (role: Role) => Role) =>
    teams.map((team) => ({ ...team, roles: team.roles.map(change) }))

  switch (change.type) {
    case "addPerson":
      return roles((role) =>
        role.id !== change.roleId || role.people.some((p) => p.personId === change.person.personId)
          ? role
          : {
              ...role,
              people: [
                ...role.people,
                { ...change.person, id: change.tempId, isActive: true, saving: true },
              ],
            },
      )
    case "removePerson":
      return roles((role) => ({
        ...role,
        people: role.people.filter((p) => p.id !== change.assignmentId),
      }))
    case "addTeam": {
      if (teams.some((team) => sameName(team.name, change.name))) return teams
      const { tempId, name, description } = change
      const role = newRole(`${tempId}-role`, { name: DEFAULT_ROLE_NAME, description: null })
      return [...teams, { id: tempId, name, description, roles: [role], saving: true }]
    }
    case "updateTeam":
      return teams.map((team) =>
        team.id === change.teamId
          ? { ...team, name: change.name, description: change.description, saving: true }
          : team,
      )
    case "deleteTeam":
      return teams.filter((team) => team.id !== change.teamId)
    case "addRole":
      return teams.map((team) =>
        team.id !== change.teamId || team.roles.some((r) => sameName(r.name, change.name))
          ? team
          : { ...team, roles: [...team.roles, newRole(change.tempId, change)] },
      )
    case "updateRole":
      return roles((role) =>
        role.id === change.roleId
          ? { ...role, name: change.name, description: change.description, saving: true }
          : role,
      )
    case "deleteRole":
      return teams.map((team) => ({
        ...team,
        roles: team.roles.filter((role) => role.id !== change.roleId),
      }))
  }
}

/** A team as shown: it, its roles and their people may be marked as still saving. */
export type Shown<T extends { roles: { people: object[] }[] }> = Omit<T, "roles"> & {
  saving?: boolean
  roles: (Omit<T["roles"][number], "people"> & {
    saving?: boolean
    people: (T["roles"][number]["people"][number] & { saving?: boolean })[]
  })[]
}

export const applyRosterChanges = <T extends Team>(teams: T[], changes: RosterChange[]) =>
  changes.reduce<Team[]>(applyChange, teams) as Shown<T>[]
