import { createFileRoute } from "@tanstack/react-router"

import { AppBreadcrumb } from "#/components/app-breadcrumb"

export const Route = createFileRoute("/calendar/")({
  component: CalendarDashboardPage,
})

function CalendarDashboardPage() {
  return (
    <div className="flex flex-col gap-6">
      <AppBreadcrumb current="Calendar Dashboard" />
    </div>
  )
}
