import { createFileRoute, Outlet, redirect } from "@tanstack/react-router"

import { getAppUser } from "#/permissions/app-access"
import { canEditTemplates, defineServingPermissions } from "#/permissions/serving-permissions"
import { myPermissionsQuery } from "#/server/permissions.queries"

// Layout route for the template pages, which need `template-editor`. `beforeLoad` runs ahead of
// the pages' loaders, so nothing is fetched for anyone without it. The server functions check too.
export const Route = createFileRoute("/serving/templates")({
  beforeLoad: async ({ context }) => {
    const user = await getAppUser(context.queryClient, "serving")
    const permissions = await context.queryClient.query(myPermissionsQuery(user.id))
    if (!canEditTemplates(defineServingPermissions(permissions.serving))) {
      throw redirect({ to: "/serving" })
    }
  },
  component: Outlet,
})
