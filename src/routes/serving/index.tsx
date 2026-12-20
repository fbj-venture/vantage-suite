import { createFileRoute } from "@tanstack/react-router"

import { AppBreadcrumb } from "#/components/app-breadcrumb"

export const Route = createFileRoute("/serving/")({
  component: ServingDashboardPage,
})

function ServingDashboardPage() {
  return (
    <div className="flex flex-col gap-6">
      <AppBreadcrumb current="Serving Dashboard" />
    </div>
  )
}
