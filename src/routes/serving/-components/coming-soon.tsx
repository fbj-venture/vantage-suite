import { ConstructionIcon, type LucideIcon } from "lucide-react"
import type { ReactNode } from "react"

import { AppBreadcrumb } from "#/components/app-breadcrumb"
import { EmptyPage } from "./empty-page"

/** A placeholder for a Serving page that is linked to but not built yet. */
export function ComingSoon({
  title,
  icon = ConstructionIcon,
  children,
}: {
  title: string
  icon?: LucideIcon
  children?: ReactNode
}) {
  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6">
      <AppBreadcrumb parent={{ label: "Serving", to: "/serving" }} current={title} />
      <h1 className="font-display text-2xl font-bold">{title}</h1>
      {children}
      <EmptyPage icon={icon} title="Coming soon">
        This page is not built yet.
      </EmptyPage>
    </div>
  )
}
