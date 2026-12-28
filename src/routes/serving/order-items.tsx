import { useQuery } from "@tanstack/react-query"
import { createFileRoute, getRouteApi, redirect } from "@tanstack/react-router"
import { useState } from "react"

import { AppBreadcrumb } from "#/components/app-breadcrumb"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "#/components/ui/tabs"
import { getAppUser } from "#/permissions/app-access"
import {
  canEditServices,
  canSchedule,
  defineServingPermissions,
} from "#/permissions/serving-permissions"
import { myPermissionsQuery } from "#/server/permissions.queries"
import { KindsList } from "./-components/kinds-list"
import { itemKindsOptions, songsOptions } from "./-components/order.queries"
import { SongsTable } from "./-components/songs-table"

const layout = getRouteApi("/serving")

/**
 * The kinds of item an order of service can hold, and the song library. For editors, though only
 * schedulers see the kinds:
 * `beforeLoad` runs ahead of the loader, so nothing is fetched for anyone else. The server
 * functions check too.
 */
export const Route = createFileRoute("/serving/order-items")({
  beforeLoad: async ({ context }) => {
    const user = await getAppUser(context.queryClient, "serving")
    const permissions = await context.queryClient.query(myPermissionsQuery(user.id))
    if (!canEditServices(defineServingPermissions(permissions.serving))) {
      throw redirect({ to: "/serving" })
    }
  },
  loader: ({ context }) =>
    Promise.all([
      context.queryClient.query(itemKindsOptions),
      context.queryClient.query(songsOptions),
    ]),
  component: OrderItemsPage,
})

function OrderItemsPage() {
  const [tab, setTab] = useState("songs")
  // Already loaded by the /serving layout.
  const user = layout.useLoaderData()
  const { data: permissions } = useQuery(myPermissionsQuery(user.id))
  const showKinds = canSchedule(defineServingPermissions(permissions?.serving))

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6">
      <AppBreadcrumb parent="/serving" current="Order of service items" />
      <h1 className="font-display text-2xl font-bold">Order of service items</h1>
      <Tabs value={tab} onValueChange={setTab} className="gap-3">
        <TabsList variant="folder">
          <TabsTrigger value="songs">Songs</TabsTrigger>
          {showKinds && <TabsTrigger value="kinds">Kinds</TabsTrigger>}
        </TabsList>
        <TabsContent value="songs">
          <SongsTable />
        </TabsContent>
        {showKinds && (
          <TabsContent value="kinds">
            <KindsList />
          </TabsContent>
        )}
      </Tabs>
    </div>
  )
}
