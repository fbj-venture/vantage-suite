import { createServerFn } from "@tanstack/react-start"

import { assertCan, canViewPeople } from "#/permissions/people-permissions"
import { listEveryone } from "#/server/people-list.query"
import { requirePeopleViewer } from "#/server/require-people-viewer"

export const listPeople = createServerFn({ method: "GET" })
  .middleware([requirePeopleViewer])
  .handler(async ({ context }) => {
    assertCan(context.ability, canViewPeople)
    return listEveryone()
  })
