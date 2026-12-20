import { createFileRoute } from "@tanstack/react-router"

import { AppBreadcrumb } from "#/components/app-breadcrumb"

export const Route = createFileRoute("/people/")({
  component: PeopleDashboardPage,
})

function PeopleDashboardPage() {
  return (
    <div className="flex flex-col gap-6">
      <AppBreadcrumb current="People Dashboard" />
    </div>
  )
}
