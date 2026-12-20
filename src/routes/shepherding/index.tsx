import { createFileRoute } from "@tanstack/react-router"

import { AppBreadcrumb } from "#/components/app-breadcrumb"

export const Route = createFileRoute("/shepherding/")({
  component: ShepherdingDashboardPage,
})

function ShepherdingDashboardPage() {
  return (
    <div className="flex flex-col gap-6">
      <AppBreadcrumb current="Shepherding Dashboard" />
    </div>
  )
}
