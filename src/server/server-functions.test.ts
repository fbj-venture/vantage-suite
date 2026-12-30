import { describe, expect, it, vi } from "vite-plus/test"

// Records the guards each server function is built with, in place of building it.
vi.mock("@tanstack/react-start", () => ({
  createServerFn: () => {
    let guards: string[] = []
    const builder = {
      middleware: (list: { guard: string }[]) => {
        guards = list.map((item) => item.guard)
        return builder
      },
      validator: () => builder,
      handler: () => ({ serverFnGuards: guards }),
    }
    return builder
  },
}))
vi.mock("#/db", () => ({ db: {} }))
vi.mock("#/lib/auth", () => ({ auth: {} }))

const guard = vi.hoisted(() => (name: string) => ({ guard: name }))
vi.mock("#/server/require-admin", () => ({ requireAdmin: guard("admin") }))
vi.mock("#/server/require-people-viewer", () => ({ requirePeopleViewer: guard("people-viewer") }))
vi.mock("#/server/require-people-editor", () => ({ requirePeopleEditor: guard("people-editor") }))
vi.mock("#/server/require-serving-viewer", () => ({ requireServingViewer: guard("viewer") }))
vi.mock("#/server/require-editor", () => ({ requireEditor: guard("editor") }))
vi.mock("#/server/require-scheduler", () => ({ requireScheduler: guard("scheduler") }))
vi.mock("#/server/require-template-editor", () => ({
  requireTemplateEditor: guard("template-editor"),
}))

/** Every server function's guards, by name. */
async function declared() {
  const modules = import.meta.glob(["../**/*.{ts,tsx}", "!../**/*.test.*"], {
    query: "?raw",
    import: "default",
    eager: true,
  }) as Record<string, string>
  const loaders = import.meta.glob(["../**/*.ts", "!../**/*.test.*"])
  const found: Record<string, string> = {}
  for (const [path, source] of Object.entries(modules)) {
    if (!source.includes("createServerFn(")) continue
    const loaded = (await loaders[path]()) as Record<string, { serverFnGuards?: string[] }>
    for (const [name, value] of Object.entries(loaded)) {
      if (value?.serverFnGuards) found[name] = value.serverFnGuards.join("+")
    }
  }
  return found
}

const by = (guards: string, names: string) =>
  Object.fromEntries(names.split(/\s+/).map((name) => [name, guards]))

describe("server functions", () => {
  // A new server function fails this until it is listed with the check it needs.
  it("each runs the permission check it should", async () => {
    expect(await declared()).toEqual({
      // Public, or checking the session or a link's token in the handler.
      ...by(
        "",
        `checkNotice continueNotice resendNotice requestPasswordReset resetPassword
         sendMyPasswordLink getMyPermissions updateMyPreferences getSessionUser signOut signIn
         stopImpersonating`,
      ),
      ...by(
        "admin",
        `searchAccountPeople setUserActive deleteUser impersonateUser createUserAccount
         setUserPermissions updateUserProfile sendPasswordLink getUser listUsers linkPerson`,
      ),
      // The skills functions check in the handler who may change whose.
      ...by(
        "people-viewer",
        `getPersonSummary getPersonDetails getPersonSkills addPersonSkills removePersonSkill
         suggestSkills searchBySkills listAnniversaries listBirthdays listRecentPeople
         recordSelectedPerson removeRecentPerson clearRecentPeople searchPeople uploadPersonPhoto
         deletePersonPhoto listPeople`,
      ),
      ...by(
        "people-editor",
        `moveHousehold addToHousehold removeFromHousehold makeMainHousehold setPrimaryContact
         renameHousehold findPeopleWithName createPerson updatePersonNames updatePersonDates
         updatePersonPersonal saveContacts searchHouseholds getHousehold`,
      ),
      ...by(
        "viewer",
        `getMyBlockouts saveMyBlockout deleteMyBlockout getMyServing answerServing setMyHouseholdAnswers getOrderOfService listSeries getServiceDetail
         listUpcomingServices`,
      ),
      ...by(
        "editor",
        `getNotifyPreview sendServiceNotifications resendNotification acceptForPerson
         listItemKinds listSongs searchSongs addOrderItem updateOrderItem removeOrderItem
         reorderOrderItems setSongListUrl addItemSong addNewItemSong removeItemSong
         reorderItemSongs saveSong deleteSong
         searchServicePeople addServiceTeam updateServiceTeam deleteServiceTeam
         addServiceRole updateServiceRole deleteServiceRole addServicePerson removeServicePerson`,
      ),
      ...by(
        "scheduler",
        `listLineupServices addToLineup searchBlockoutPeople getPersonBlockouts savePersonBlockout deletePersonBlockout
         getServiceCopyPlan createServiceCopies updateService deleteService saveSeries deleteSeries
         uploadSeriesImage deleteSeriesImage addItemKind renameItemKind deleteItemKind reorderItemKinds`,
      ),
      ...by("template-editor+scheduler", `getServicePlan createTemplateServices`),
      ...by(
        "template-editor",
        `listTemplates getTemplate searchTemplatePeople reorderTemplates createTemplate
         updateTemplate updateTemplateSchedule duplicateTemplate deleteTemplate addTeam
         reorderTeams updateTeam deleteTeam addRole updateRole deleteRole addTemplatePerson
         removeTemplatePerson setTeamLeader`,
      ),
    })
  })
})
