import { createFileRoute } from "@tanstack/react-router"

import { AppBreadcrumb } from "#/components/app-breadcrumb"

export const Route = createFileRoute("/groups/")({
  component: GroupsDashboardPage,
})

function GroupsDashboardPage() {
  return (
    <div className="flex flex-col gap-6">
      <AppBreadcrumb current="Groups Dashboard" />
    </div>
  )
}
